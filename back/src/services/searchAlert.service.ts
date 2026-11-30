import { env } from "../config/env";
import type { FrontLocale } from "../dto/auth.dto";
import type { CreateSearchAlertDto } from "../dto/searchAlert.dto";
import type { SearchAlert } from "../entities/SearchAlert";
import { brandRepository } from "../repositories/brand.repository";
import { carModelRepository } from "../repositories/carModel.repository";
import { categoryRepository } from "../repositories/category.repository";
import { listingRepository } from "../repositories/listing.repository";
import {
  searchAlertNotificationRepository,
  searchAlertRepository,
} from "../repositories/searchAlert.repository";
import { ApiError } from "../utils/ApiError";
import { frontUrl } from "../utils/frontUrl";
import {
  CRITERIA_KEYS,
  MAX_ALERTS_PER_USER,
  alertMatches,
  hasCriteria,
  sameCriteria,
  type AlertCriteria,
} from "../utils/searchAlertRules";
import { slugify } from "../utils/slugify";
import { mailer } from "./mail/mailer";
import { searchAlertEmail } from "./mail/searchAlertTemplates";

export interface SearchAlertResponse extends AlertCriteria {
  id: number;
  brand: { id: number; name: string } | null;
  model: { id: number; name: string } | null;
  category: { id: number; name: string } | null;
  locale: string;
  lastNotifiedAt: string | null;
  createdAt: string;
}

const criteriaOf = (alert: AlertCriteria): AlertCriteria =>
  Object.fromEntries(CRITERIA_KEYS.map((key) => [key, alert[key] ?? null])) as unknown as AlertCriteria;

function toResponse(alert: SearchAlert): SearchAlertResponse {
  return {
    id: alert.id,
    ...criteriaOf(alert),
    brand: alert.brand ? { id: alert.brand.id, name: alert.brand.name } : null,
    model: alert.model ? { id: alert.model.id, name: alert.model.name } : null,
    category: alert.category ? { id: alert.category.id, name: alert.category.name } : null,
    locale: alert.locale,
    lastNotifiedAt: alert.lastNotifiedAt?.toISOString() ?? null,
    createdAt: alert.createdAt.toISOString(),
  };
}

const asLocale = (value: string): FrontLocale =>
  value === "en" || value === "nl" ? value : "fr";

/** The referenced brand / model / category exist, and the model belongs to the brand. */
async function assertReferences(dto: AlertCriteria): Promise<void> {
  if (dto.brandId !== null && !(await brandRepository.existsBy({ id: dto.brandId }))) {
    throw ApiError.badRequest(`Brand ${dto.brandId} not found`);
  }
  if (dto.modelId !== null) {
    const model = await carModelRepository.findOneBy({ id: dto.modelId });
    if (!model) throw ApiError.badRequest(`Model ${dto.modelId} not found`);
    if (dto.brandId !== null && model.brandId !== dto.brandId) {
      throw ApiError.badRequest("The model does not belong to the brand");
    }
  }
  if (dto.categoryId !== null && !(await categoryRepository.existsBy({ id: dto.categoryId }))) {
    throw ApiError.badRequest(`Category ${dto.categoryId} not found`);
  }
}

/**
 * Saved searches of a customer, and the e-mail sent when a matching listing
 * is published. Each listing is announced at most once per alert, and a
 * customer whose several alerts match the same listing gets a single e-mail.
 */
export const searchAlertService = {
  async list(userId: number): Promise<SearchAlertResponse[]> {
    return (await searchAlertRepository.findByUser(userId)).map(toResponse);
  },

  async create(userId: number, dto: CreateSearchAlertDto): Promise<SearchAlertResponse> {
    const criteria = criteriaOf({ ...dto, search: dto.search?.trim() || null } as AlertCriteria);
    if (!hasCriteria(criteria)) {
      throw ApiError.badRequest("Choose at least one criterion for the alert", { reason: "no_criteria" });
    }
    await assertReferences(criteria);

    const existing = await searchAlertRepository.findBy({ userId });
    if (existing.some((alert) => sameCriteria(criteriaOf(alert), criteria))) {
      throw ApiError.conflict("You already have an alert for this search", { reason: "duplicate" });
    }
    if (existing.length >= MAX_ALERTS_PER_USER) {
      throw ApiError.conflict(`At most ${MAX_ALERTS_PER_USER} alerts per account`, { reason: "limit" });
    }

    const saved = await searchAlertRepository.save(
      searchAlertRepository.create({ userId, ...criteria, locale: dto.locale }),
    );
    const reloaded = (await searchAlertRepository.findByUser(userId)).find((alert) => alert.id === saved.id);
    if (!reloaded) throw new Error("Search alert could not be reloaded after creation");
    return toResponse(reloaded);
  },

  async remove(userId: number, id: number): Promise<void> {
    const result = await searchAlertRepository.delete({ id, userId });
    if (!result.affected) throw ApiError.notFound(`Alert ${id} not found`);
  },

  /**
   * A listing has just been published: e-mails the owners of the matching
   * alerts. Runs after the response (never blocks nor fails the publication);
   * errors are only logged.
   */
  async notifyNewListing(listingId: number): Promise<void> {
    const listing = await listingRepository.findOne({ where: { id: listingId }, relations: { model: true } });
    if (!listing || listing.status !== "published" || !listing.model) return;

    const target = {
      brandId: listing.model.brandId,
      modelId: listing.modelId,
      categoryId: listing.categoryId,
      fuelType: listing.fuelType,
      transmission: listing.transmission,
      price: listing.price,
      year: listing.year,
      mileage: listing.mileage,
      title: listing.title,
    };
    const matching = (await searchAlertRepository.findAllWithUser()).filter((alert) =>
      alertMatches(criteriaOf(alert), target),
    );
    if (matching.length === 0) return;

    // Recorded first: a concurrent call (published twice quickly) sends nothing more.
    const recorded = new Set(
      await searchAlertNotificationRepository.record(
        listingId,
        matching.map((alert) => alert.id),
      ),
    );
    const byUser = new Map<number, SearchAlert[]>();
    for (const alert of matching.filter((a) => recorded.has(a.id))) {
      byUser.set(alert.userId, [...(byUser.get(alert.userId) ?? []), alert]);
    }

    const path = `/annonces/${listing.id}-${slugify(listing.title)}`;
    for (const alerts of byUser.values()) {
      const { user } = alerts[0];
      const locale = asLocale(alerts[0].locale);
      try {
        await mailer.send(
          searchAlertEmail({
            to: user.email,
            firstName: user.firstName,
            locale,
            company: env.COMPANY_NAME,
            listing: { title: listing.title, price: listing.price, year: listing.year, mileage: listing.mileage },
            link: frontUrl(locale, path),
            manageLink: `${frontUrl(locale, "/mon-compte")}#alertes`,
          }),
        );
        await searchAlertRepository.update(
          alerts.map((alert) => alert.id),
          { lastNotifiedAt: new Date() },
        );
      } catch (err) {
        console.error(`[alerts] e-mail for listing ${listingId} to user ${user.id} failed:`, err);
      }
    }
  },
};

/** Fire-and-forget wrapper for the listing / stock services. */
export function announceListing(listingId: number): void {
  searchAlertService.notifyNewListing(listingId).catch((err: unknown) => {
    console.error(`[alerts] matching listing ${listingId} failed:`, err);
  });
}

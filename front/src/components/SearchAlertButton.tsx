"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import Row from "react-bootstrap/Row";
import { ToastMessage } from "@/components/ToastMessage";
import { RangeOptionSelect } from "@/components/RangeOptionSelect";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { usePublicErrorMessage } from "@/hooks/usePublicErrorMessage";
import { ApiClientError } from "@/services/apiClient";
import { searchAlertService } from "@/services/searchAlertService";
import type { Brand } from "@/types/brand";
import type { CarModel } from "@/types/carModel";
import type { Category } from "@/types/category";
import type { SearchAlert } from "@/types/searchAlert";
import { FUEL_TYPES, TRANSMISSIONS } from "@/types/vehicle";
import { EMPTY_FILTERS, hasInvalidRange, toQuery, type FilterForm } from "@/utils/listingFilters";
import { setReturnPath } from "@/utils/returnPath";
import { MAX_SEARCH_ALERTS, criteriaFromFilters, describeAlert, hasCriteria } from "@/utils/searchAlerts";

const BELL = "M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0";

const conflictReason = (err: unknown): string | null =>
  err instanceof ApiClientError && err.status === 409
    ? ((err.details as { reason?: string } | undefined)?.reason ?? null)
    : null;

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/**
 * « Créer une alerte » on the listings page. Opens a form where the customer
 * chooses the criteria — prefilled with the filters on screen — with the
 * alert written out as it will be saved; at least one criterion is required
 * (an alert without any would announce every new car). A visitor is sent to
 * the login page and comes back to the same search.
 */
export function SearchAlertButton({
  filters,
  brands,
  models,
  categories,
}: {
  /** Applied filters of the page: the starting point of the alert. */
  filters: FilterForm;
  /** Choices offered, as on the page (derived from the published listings). */
  brands: Brand[];
  models: CarModel[];
  categories: Category[];
}) {
  const router = useRouter();
  const { user, initializing } = useAuth();
  const { t, locale, withLocale } = useLanguage();
  const toMessage = usePublicErrorMessage();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FilterForm>(filters);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState("");

  // The confirmation goes away on its own, like the other inline messages.
  useEffect(() => {
    if (!created) return;
    const timer = window.setTimeout(() => setCreated(false), 8000);
    return () => window.clearTimeout(timer);
  }, [created]);

  const criteria = useMemo(() => criteriaFromFilters(form), [form]);
  const invalidRange = hasInvalidRange(toQuery(form));
  const ready = hasCriteria(criteria) && !invalidRange;
  const brandModels = form.brandId ? models.filter((model) => model.brandId === Number(form.brandId)) : models;

  // The alert in words, as the account page will show it.
  const preview = useMemo(() => {
    const brand = brands.find((b) => b.id === criteria.brandId);
    const model = models.find((m) => m.id === criteria.modelId);
    const category = categories.find((c) => c.id === criteria.categoryId);
    const alert: SearchAlert = {
      ...criteria,
      id: 0,
      brand: brand ? { id: brand.id, name: brand.name } : null,
      model: model ? { id: model.id, name: model.name } : null,
      category: category ? { id: category.id, name: category.name } : null,
      locale,
      lastNotifiedAt: null,
      createdAt: "",
    };
    return describeAlert(alert, t, locale);
  }, [criteria, brands, models, categories, t, locale]);

  function start() {
    if (initializing) return;
    if (!user) {
      setReturnPath(window.location.pathname + window.location.search);
      router.push(withLocale("/connexion"));
      return;
    }
    setForm({ ...filters, sort: EMPTY_FILTERS.sort });
    setError("");
    setOpen(true);
  }

  function set<K extends keyof FilterForm>(field: K, value: FilterForm[K]) {
    setForm((current) => ({ ...current, [field]: value, ...(field === "brandId" ? { modelId: "" } : {}) }));
  }

  async function save() {
    if (!ready) return;
    setSaving(true);
    setError("");
    try {
      await searchAlertService.create(criteria, locale);
      setOpen(false);
      setCreated(true);
      toast.success(t.alerts.created);
    } catch (err) {
      const reason = conflictReason(err);
      setError(
        reason === "duplicate"
          ? t.alerts.duplicate
          : reason === "limit"
            ? t.alerts.limit(MAX_SEARCH_ALERTS)
            : toMessage(err, t.alerts.error),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {created ? (
        <span className="chc-alert-created" role="status">
          <Icon d="M20 6 9 17l-5-5" />
          {t.alerts.created}
          <Link href={`${withLocale("/mon-compte")}#alertes`} className="ms-1">
            {t.alerts.manage}
          </Link>
        </span>
      ) : (
        <Button
          type="button"
          variant="outline-primary"
          className="d-inline-flex align-items-center gap-2"
          onClick={start}
          title={t.alerts.createHint}
        >
          <Icon d={BELL} />
          {t.alerts.create}
        </Button>
      )}

      <Modal show={open} onHide={() => setOpen(false)} centered size="lg">
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Modal.Header closeButton>
            <Modal.Title className="h5 d-flex align-items-center gap-2">
              <Icon d={BELL} />
              {t.alerts.modalTitle}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="text-secondary small">{t.alerts.modalIntro}</p>
            <ToastMessage message={error} />
            <Row className="g-3">
              <Form.Group as={Col} xs={6} md={4} controlId="alert-brand">
                <Form.Label className="small mb-1">{t.listings.brand}</Form.Label>
                <Form.Select value={form.brandId} onChange={(e) => set("brandId", e.target.value)}>
                  <option value="">{t.listings.brandAll}</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group as={Col} xs={6} md={4} controlId="alert-model">
                <Form.Label className="small mb-1">{t.listings.model}</Form.Label>
                <Form.Select value={form.modelId} onChange={(e) => set("modelId", e.target.value)}>
                  <option value="">{t.listings.modelAll}</option>
                  {brandModels.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group as={Col} xs={12} md={4} controlId="alert-category">
                <Form.Label className="small mb-1">{t.listings.category}</Form.Label>
                <Form.Select value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                  <option value="">{t.listings.categoryAll}</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group as={Col} xs={6} md={4} controlId="alert-fuel">
                <Form.Label className="small mb-1">{t.listings.fuel}</Form.Label>
                <Form.Select value={form.fuelType} onChange={(e) => set("fuelType", e.target.value)}>
                  <option value="">{t.listings.fuelAll}</option>
                  {FUEL_TYPES.map((fuel) => (
                    <option key={fuel} value={fuel}>
                      {t.vehicle.fuelType[fuel]}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group as={Col} xs={6} md={4} controlId="alert-transmission">
                <Form.Label className="small mb-1">{t.listings.transmission}</Form.Label>
                <Form.Select value={form.transmission} onChange={(e) => set("transmission", e.target.value)}>
                  <option value="">{t.listings.transmissionAll}</option>
                  {TRANSMISSIONS.map((gearbox) => (
                    <option key={gearbox} value={gearbox}>
                      {t.vehicle.transmission[gearbox]}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group as={Col} xs={12} md={4} controlId="alert-mileage">
                <Form.Label className="small mb-1">{t.listings.maxMileage}</Form.Label>
                <RangeOptionSelect kind="mileage" value={form.maxMileage} onChange={(value) => set("maxMileage", value)} placeholder={t.listings.maxMileage} />
              </Form.Group>
              <Form.Group as={Col} xs={6} md={3} controlId="alert-min-price">
                <Form.Label className="small mb-1">{t.listings.minPrice}</Form.Label>
                <RangeOptionSelect kind="price" value={form.minPrice} onChange={(value) => set("minPrice", value)} placeholder={t.listings.minPrice} />
              </Form.Group>
              <Form.Group as={Col} xs={6} md={3} controlId="alert-max-price">
                <Form.Label className="small mb-1">{t.listings.maxPrice}</Form.Label>
                <RangeOptionSelect kind="price" value={form.maxPrice} onChange={(value) => set("maxPrice", value)} placeholder={t.listings.maxPrice} />
              </Form.Group>
              <Form.Group as={Col} xs={6} md={3} controlId="alert-min-year">
                <Form.Label className="small mb-1">{t.listings.minYear}</Form.Label>
                <RangeOptionSelect kind="year" value={form.minYear} onChange={(value) => set("minYear", value)} placeholder={t.listings.minYear} />
              </Form.Group>
              <Form.Group as={Col} xs={6} md={3} controlId="alert-max-year">
                <Form.Label className="small mb-1">{t.listings.maxYear}</Form.Label>
                <RangeOptionSelect kind="year" value={form.maxYear} onChange={(value) => set("maxYear", value)} placeholder={t.listings.maxYear} />
              </Form.Group>
              <Form.Group as={Col} xs={12} controlId="alert-keyword">
                <Form.Label className="small mb-1">{t.alerts.keyword}</Form.Label>
                <Form.Control
                  value={form.search}
                  maxLength={100}
                  placeholder={t.alerts.keywordPlaceholder}
                  onChange={(e) => set("search", e.target.value)}
                />
                <Form.Text>{t.alerts.keywordHint}</Form.Text>
              </Form.Group>
            </Row>

            <div className="chc-alert-preview mt-4" aria-live="polite">
              {invalidRange ? (
                <span className="text-warning-emphasis small fw-semibold">{t.listings.invalidRange}</span>
              ) : preview.length === 0 ? (
                <span className="text-secondary small">{t.alerts.needCriterion}</span>
              ) : (
                <>
                  <span className="small fw-semibold me-1">{t.alerts.preview}</span>
                  {preview.map((part) => (
                    <span key={part} className="chc-alert-chip">
                      {part}
                    </span>
                  ))}
                </>
              )}
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setOpen(false)}>
              {t.alerts.cancel}
            </Button>
            <Button type="submit" disabled={!ready || saving}>
              {saving ? t.alerts.creating : t.alerts.save}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}

"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import { useAuth } from "@/context/AuthContext";
import { ErrorAlert } from "@/components/ErrorAlert";
import { ListingCard } from "@/components/ListingCard";
import { ListingCardSkeleton } from "@/components/ListingCardSkeleton";
import { useLanguage } from "@/context/LanguageContext";
import { listingService, listingsKey } from "@/services/listingService";
import { peekQuery } from "@/utils/queryCache";
import type { Brand } from "@/types/brand";
import type { CarModel } from "@/types/carModel";
import type { Category } from "@/types/category";
import type { Listing, ListingSort } from "@/types/listing";
import { FUEL_TYPES, TRANSMISSIONS } from "@/types/vehicle";
import { usePublicErrorMessage } from "@/hooks/usePublicErrorMessage";
import { RangeOptionSelect } from "@/components/RangeOptionSelect";
import { SearchAlertButton } from "@/components/SearchAlertButton";
import {
  EMPTY_FILTERS,
  filtersFromSearchParams,
  filtersToSearchParams,
  hasInvalidRange,
  toQuery,
  type FilterForm,
} from "@/utils/listingFilters";

/**
 * `useSearchParams` needs a Suspense boundary on a prerendered page: the
 * filter-dependent part renders on the client, the skeleton stands in.
 */
export default function ListingsPage() {
  return (
    <Suspense
      fallback={
        <Row xs={2} lg={3} className="g-2 g-sm-3 g-lg-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Col key={i}>
              <ListingCardSkeleton />
            </Col>
          ))}
        </Row>
      }
    >
      <ListingsBrowser />
    </Suspense>
  );
}

/**
 * The applied filters live in the URL (`?brandId=3&sort=price_asc`): a search
 * survives a reload, a shared link, the back button and a language switch.
 * The form holds the edits not applied yet.
 */
function ListingsBrowser() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isAdmin } = useAuth();
  const { t, withLocale } = useLanguage();
  const toMessage = usePublicErrorMessage();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [models, setModels] = useState<CarModel[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const queryString = searchParams.toString();
  const applied = useMemo(
    () => filtersFromSearchParams(new URLSearchParams(queryString)),
    [queryString],
  );
  const [form, setForm] = useState<FilterForm>(applied);
  /** Phones only: the filter panel is folded behind a toggle (always open from `md`). */
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [rangeError, setRangeError] = useState(false);
  // URL changed from outside the form (back / forward): show what is applied.
  const [syncedQuery, setSyncedQuery] = useState(queryString);
  if (queryString !== syncedQuery) {
    setSyncedQuery(queryString);
    setForm(applied);
  }

  // Seen before in this tab (back from a listing…): shown at once, then refreshed.
  const [listings, setListings] = useState<Listing[]>(
    () => peekQuery<Listing[]>(listingsKey(toQuery(applied))) ?? [],
  );
  const [status, setStatus] = useState<"loading" | "ready" | "error">(() =>
    peekQuery(listingsKey(toQuery(applied))) ? "ready" : "loading",
  );
  /** New filters applied: the current results stay, dimmed, until the new ones arrive. */
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Visitors never see the brand / model / category catalogue directly —
    // those endpoints are admin only. The public filter options are derived
    // from the published listings themselves.
    listingService
      .list({ status: "published" })
      .then((all) => {
        const brandMap = new Map<number, Brand>();
        const modelMap = new Map<number, CarModel>();
        const categoryMap = new Map<number, Category>();
        for (const listing of all) {
          if (listing.model?.brand) {
            brandMap.set(listing.model.brand.id, listing.model.brand);
          }
          if (listing.model) modelMap.set(listing.model.id, listing.model);
          if (listing.category) {
            categoryMap.set(listing.category.id, listing.category);
          }
        }
        const byName = (a: { name: string }, b: { name: string }) =>
          a.name.localeCompare(b.name, "fr");
        setBrands([...brandMap.values()].sort(byName));
        setModels([...modelMap.values()].sort(byName));
        setCategories([...categoryMap.values()].sort(byName));
      })
      .catch(() => {
        /* filters stay empty; the listing query still works */
      });
  }, []);

  useEffect(() => {
    let active = true;
    const query = toQuery(applied);
    const known = peekQuery<Listing[]>(listingsKey(query));
    if (known) {
      setListings(known);
      setStatus("ready");
    } else {
      // Keep what is on screen (dimmed) rather than flashing the skeletons.
      setStatus((current) => (current === "ready" ? current : "loading"));
      setRefreshing(true);
    }
    listingService
      .list(query)
      .then((data) => {
        if (!active) return;
        setListings(data);
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(toMessage(err, t.common.unknownError));
        setStatus("error");
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [applied]);

  const visibleModels = useMemo(
    () =>
      form.brandId
        ? models.filter((model) => model.brandId === Number(form.brandId))
        : models,
    [models, form.brandId],
  );

  function set<K extends keyof FilterForm>(field: K, value: FilterForm[K]) {
    setRangeError(false);
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "brandId") next.modelId = "";
      return next;
    });
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(applied);
  const hasFilters =
    JSON.stringify(applied) !== JSON.stringify(EMPTY_FILTERS);

  function navigate(next: FilterForm) {
    const query = filtersToSearchParams(next);
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function apply() {
    const invalid = hasInvalidRange(toQuery(form));
    setRangeError(invalid);
    if (invalid) return;
    navigate(form);
  }

  function reset() {
    setRangeError(false);
    setForm({ ...EMPTY_FILTERS });
    navigate(EMPTY_FILTERS);
  }

  return (
    <section>
      <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-4">
        <div>
          <h1 className="h3 mb-0">{t.listings.title}</h1>
          {status === "ready" && (
            <p className="text-secondary small mb-0">
              {t.listings.available(listings.length)}
            </p>
          )}
        </div>
        <div className="d-flex flex-wrap justify-content-end gap-2 ms-auto">
          <SearchAlertButton filters={applied} brands={brands} models={models} categories={categories} />
          <Link href={withLocale("/trouver")} className="btn btn-outline-primary chc-finder-link">
            ✦ {t.finder.cta}
          </Link>
          {isAdmin && (
            <Link
              href={withLocale("/admin/annonces")}
              className="btn btn-outline-secondary"
            >
              {t.listings.manage}
            </Link>
          )}
        </div>
      </div>

      <Form
        className="chc-panel border rounded-3 p-3 mb-4"
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <Button
          type="button"
          variant="outline-secondary"
          className="d-md-none w-100 d-flex align-items-center justify-content-between"
          aria-expanded={filtersOpen}
          aria-controls="listing-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <span className="d-inline-flex align-items-center gap-2">
            {t.listings.filtersToggle}
            {hasFilters && (
              <span className="badge rounded-pill text-bg-primary">
                {t.listings.filtersActive}
              </span>
            )}
          </span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{
              transform: filtersOpen ? "rotate(180deg)" : undefined,
              transition: "transform 0.2s ease",
            }}
          >
            <path d="M3 6l5 5 5-5" />
          </svg>
        </Button>

        <div
          id="listing-filters"
          className={filtersOpen ? "mt-3 mt-md-0" : "d-none d-md-block"}
        >
        <Row className="g-3">
          <Col xs={12} md={6} lg={4}>
            <Form.Label className="small mb-1">{t.listings.search}</Form.Label>
            <Form.Control
              value={form.search}
              onChange={(e) => set("search", e.target.value)}
              placeholder={t.listings.searchPlaceholder}
            />
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">{t.listings.brand}</Form.Label>
            <Form.Select
              value={form.brandId}
              onChange={(e) => set("brandId", e.target.value)}
            >
              <option value="">{t.listings.brandAll}</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">{t.listings.model}</Form.Label>
            <Form.Select
              value={form.modelId}
              onChange={(e) => set("modelId", e.target.value)}
            >
              <option value="">{t.listings.modelAll}</option>
              {visibleModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.category}
            </Form.Label>
            <Form.Select
              value={form.categoryId}
              onChange={(e) => set("categoryId", e.target.value)}
            >
              <option value="">{t.listings.categoryAll}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.sortLabel}
            </Form.Label>
            <Form.Select
              value={form.sort}
              onChange={(e) => set("sort", e.target.value as ListingSort)}
            >
              {(Object.keys(t.listings.sort) as ListingSort[]).map(
                (value) => (
                  <option key={value} value={value}>
                    {t.listings.sort[value]}
                  </option>
                ),
              )}
            </Form.Select>
          </Col>

          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">{t.listings.fuel}</Form.Label>
            <Form.Select
              value={form.fuelType}
              onChange={(e) => set("fuelType", e.target.value)}
            >
              <option value="">{t.listings.fuelAll}</option>
              {FUEL_TYPES.map((value) => (
                <option key={value} value={value}>
                  {t.vehicle.fuelType[value]}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.transmission}
            </Form.Label>
            <Form.Select
              value={form.transmission}
              onChange={(e) => set("transmission", e.target.value)}
            >
              <option value="">{t.listings.transmissionAll}</option>
              {TRANSMISSIONS.map((value) => (
                <option key={value} value={value}>
                  {t.vehicle.transmission[value]}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.minPrice}
            </Form.Label>
            <RangeOptionSelect
              kind="price"
              value={form.minPrice}
              onChange={(value) => set("minPrice", value)}
              placeholder={t.listings.minPrice}
            />
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.maxPrice}
            </Form.Label>
            <RangeOptionSelect
              kind="price"
              value={form.maxPrice}
              onChange={(value) => set("maxPrice", value)}
              placeholder={t.listings.maxPrice}
            />
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.minYear}
            </Form.Label>
            <RangeOptionSelect
              kind="year"
              value={form.minYear}
              onChange={(value) => set("minYear", value)}
              placeholder={t.listings.minYear}
            />
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.maxYear}
            </Form.Label>
            <RangeOptionSelect
              kind="year"
              value={form.maxYear}
              onChange={(value) => set("maxYear", value)}
              placeholder={t.listings.maxYear}
            />
          </Col>
          <Col xs={6} md={3} lg={2}>
            <Form.Label className="small mb-1">
              {t.listings.maxMileage}
            </Form.Label>
            <RangeOptionSelect
              kind="mileage"
              value={form.maxMileage}
              onChange={(value) => set("maxMileage", value)}
              placeholder={t.listings.maxMileage}
            />
          </Col>
        </Row>

        <div className="d-flex flex-wrap justify-content-end gap-2 mt-3">
          {(hasFilters || dirty) && (
            <Button type="button" variant="outline-secondary" onClick={reset}>
              {t.listings.reset}
            </Button>
          )}
          <div className="position-relative d-inline-block">
            <Button type="submit" disabled={!dirty}>
              {t.listings.filter}
            </Button>
            {rangeError && (
              <div className="chc-tip-bubble" role="alert">
                {t.listings.invalidRange}
              </div>
            )}
          </div>
        </div>
        </div>
      </Form>

      {status === "loading" && (
        <Row xs={2} lg={3} className="g-2 g-sm-3 g-lg-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Col key={i}>
              <ListingCardSkeleton />
            </Col>
          ))}
        </Row>
      )}

      {status === "error" && (
        <ErrorAlert message={`${t.listings.loadErrorPrefix} ${error}`} />
      )}

      {status === "ready" && listings.length === 0 && (
        <Alert variant="light" className="border text-center py-5">
          {hasFilters ? t.listings.noneFiltered : t.listings.noneAtAll}
        </Alert>
      )}

      {status === "ready" && listings.length > 0 && (
        <Row
          xs={2}
          lg={3}
          className={`g-2 g-sm-3 g-lg-4 chc-stagger chc-results${refreshing ? " is-refreshing" : ""}`}
          aria-busy={refreshing}
        >
          {listings.map((listing) => (
            <Col key={listing.id}>
              <ListingCard listing={listing} />
            </Col>
          ))}
        </Row>
      )}
    </section>
  );
}

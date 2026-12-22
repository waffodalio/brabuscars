"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import {
  EMPTY_LISTING_FORM,
  ListingFormFields,
  toListingPayload,
  type ListingFormState,
} from "@/components/admin/ListingFormFields";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { ErrorAlert } from "@/components/ErrorAlert";
import { useLanguage } from "@/context/LanguageContext";
import { carModelService } from "@/services/carModelService";
import { categoryService } from "@/services/categoryService";
import { listingImageService } from "@/services/listingImageService";
import { listingService } from "@/services/listingService";
import type { CarModel } from "@/types/carModel";
import type { Category } from "@/types/category";
import type { Listing } from "@/types/listing";
import { errorMessage } from "@/utils/errors";
import { listingPath } from "@/utils/listingPath";

/**
 * « Nouvelle annonce » in showcase mode: the listing is the only record of
 * the car, so everything is entered here — brand and model (created on the
 * spot when missing), characteristics, equipment, warranty, price,
 * description — plus at least one photo (more can be added later from the
 * listing's page).
 *
 * The listing and its photos are two API calls. If a photo fails to upload,
 * the listing already exists as a draft: the form is locked and the upload
 * can be retried (the photos already sent are not sent again).
 */
export function ShowcaseNewListing() {
  const router = useRouter();
  const { withLocale } = useLanguage();

  const [models, setModels] = useState<CarModel[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<ListingFormState>({ ...EMPTY_LISTING_FORM });
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState("");
  /** The draft once created, and how many photos it already received. */
  const [created, setCreated] = useState<Listing | null>(null);
  const sent = useRef(0);

  useEffect(() => {
    Promise.all([carModelService.list(), categoryService.list()])
      .then(([modelList, categoryList]) => {
        setModels(modelList);
        setCategories(categoryList);
      })
      .catch((err: unknown) => setLoadError(errorMessage(err, "Erreur inconnue")));
  }, []);

  function set<K extends keyof ListingFormState>(field: K, value: ListingFormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError("");
    let listing = created;
    if (!listing) {
      let payload;
      try {
        payload = toListingPayload(form);
      } catch (err) {
        setError(errorMessage(err, "Formulaire incomplet"));
        return;
      }
      if (photos.length === 0) {
        setError("Ajoutez au moins une photo.");
        return;
      }
      setSubmitting(true);
      try {
        listing = await listingService.create(payload);
        setCreated(listing);
      } catch (err) {
        setError(errorMessage(err, "Enregistrement impossible"));
        setSubmitting(false);
        return;
      }
    }

    setSubmitting(true);
    try {
      for (let i = sent.current; i < photos.length; i += 1) {
        setProgress(`Envoi des photos… ${i + 1}/${photos.length}`);
        await listingImageService.upload(listing.id, photos[i]);
        sent.current = i + 1;
      }
      router.push(withLocale(listingPath(listing)));
    } catch (err) {
      setError(
        `L'annonce est créée en brouillon, mais l'envoi de la photo ${sent.current + 1} a échoué : ${errorMessage(err, "envoi impossible")}`,
      );
      setSubmitting(false);
      setProgress("");
    }
  }

  return (
    <section style={{ maxWidth: 800 }}>
      <h1 className="h4 mb-1">Nouvelle annonce</h1>
      <p className="text-secondary mb-4">
        Renseignez le véhicule et ses photos : l&apos;annonce est créée en brouillon, vous la publiez ensuite depuis sa
        page.
      </p>
      <ErrorAlert message={loadError} />

      <Form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <ErrorAlert message={error} />

        <fieldset disabled={created !== null}>
          <Card className="mb-4">
            <Card.Body className="p-3 p-md-4">
              <ListingFormFields
                form={form}
                models={models}
                categories={categories}
                onChange={set}
                onModelsChange={setModels}
              />
            </Card.Body>
          </Card>

          <Card className="mb-2">
            <Card.Body className="p-3 p-md-4">
              <h2 className="h6 mb-3">
                Photos <span className="text-secondary fw-normal">(au moins une)</span>
              </h2>
              <PhotoPicker files={photos} onChange={setPhotos} />
            </Card.Body>
          </Card>
        </fieldset>

        <div className="d-flex flex-wrap justify-content-end align-items-center gap-3 mt-4">
          {progress && <span className="small text-secondary">{progress}</span>}
          {created && !submitting && (
            <Link href={withLocale(listingPath(created))} className="btn btn-outline-secondary">
              Ouvrir l&apos;annonce
            </Link>
          )}
          <Button type="submit" disabled={submitting || (created === null && photos.length === 0)}>
            {submitting && <Spinner as="span" size="sm" animation="border" className="me-2" />}
            {created ? "Réessayer l'envoi des photos" : "Créer l'annonce"}
          </Button>
        </div>
      </Form>
    </section>
  );
}

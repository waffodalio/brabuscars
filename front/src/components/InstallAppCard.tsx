"use client";

import { useEffect, useState } from "react";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Row from "react-bootstrap/Row";
import { useLanguage } from "@/context/LanguageContext";

/**
 * « Ajouter à l'écran d'accueil » on the account page: how to put a shortcut
 * to the site on a phone (iPhone / Android). No service worker, nothing is
 * installed beyond the shortcut (`app/manifest.ts` only gives it a name and an
 * icon). Hidden once the site is already opened from the home screen.
 */
export function InstallAppCard() {
  const { t } = useLanguage();
  const [openedFromHomeScreen, setOpenedFromHomeScreen] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone), (display-mode: minimal-ui)");
    const check = () =>
      setOpenedFromHomeScreen(
        standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
      );
    check();
    standalone.addEventListener("change", check);
    return () => standalone.removeEventListener("change", check);
  }, []);

  if (openedFromHomeScreen) return null;
  const i = t.account.install;

  return (
    <Card className="mt-4">
      <Card.Body className="p-4">
        <h2 className="h5 mb-2">{i.title}</h2>
        <p className="text-secondary mb-3">{i.intro}</p>
        <Row className="g-4">
          <Col md={6}>
            <h3 className="h6">{i.iphoneTitle}</h3>
            <ol className="mb-0 ps-3">
              {i.iphoneSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Col>
          <Col md={6}>
            <h3 className="h6">{i.androidTitle}</h3>
            <ol className="mb-0 ps-3">
              {i.androidSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Col>
        </Row>
      </Card.Body>
    </Card>
  );
}

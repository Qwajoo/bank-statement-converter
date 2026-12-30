import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import AboutPage from "./AboutPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPage from "./RefundPage";
import RefundsPage from "./RefundsPage";
import SecurityPage from "./SecurityPage";
import TermsPage from "./TermsPage";
import CsvToQboPage from "./CsvToQboPage";
import BankToQifPage from "./BankToQifPage";
import PdfToOfxPage from "./PdfToOfxPage";
import BankStatementToQboPage from "./BankStatementToQboPage";
import BankStatementToCsvPage from "./BankStatementToCsvPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/about/": AboutPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/refunds/": RefundsPage,
  "/security/": SecurityPage,
  "/terms/": TermsPage,
  "/csv-to-qbo-converter/": CsvToQboPage,
  "/bank-statement-to-qif/": BankToQifPage,
  "/convert-pdf-bank-statement-to-ofx-free/": PdfToOfxPage,
  "/bank-statement-to-qbo/": BankStatementToQboPage,
  "/bank-statement-to-csv/": BankStatementToCsvPage,
};


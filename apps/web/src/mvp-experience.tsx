import { DeviceSetup } from "./device-setup";
import { SearchField, FilterChip } from "./search-controls";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  DishExperienceCardSchema,
  type DishExperienceCard,
  type PublicCatalogRestaurantDto
} from "@tasteapp/contracts";

import { HeroImage } from "./hero-image";
import { filterDemoDishes } from "./demo-dish-search";

const demoCards: DishExperienceCard[] = [
  DishExperienceCardSchema.parse({
    assetAltText: "Spicy tonkotsu ramen in a glossy bowl",
    canonicalDishSlug: "spicy-tonkotsu-ramen",
    distanceLabel: "0.8 mi",
    hasAsset: false,
    highlights: ["Rich broth", "Tender noodles", "Chili oil"],
    id: "restaurant-dish-kizuki-ramen",
    isSaved: false,
    locationLabel: "Fremont",
    name: "Spicy tonkotsu ramen",
    priceBand: "$$",
    rank: 1,
    restaurantName: "Kizuki Ramen & Izakaya",
    scoreLabel: "4.8 food quality",
    state: "emerging"
  }),
  DishExperienceCardSchema.parse({
    assetAltText: "Spicy tonkotsu ramen in a ceramic bowl",
    canonicalDishSlug: "spicy-tonkotsu-ramen",
    distanceLabel: "1.4 mi",
    hasAsset: false,
    highlights: ["Balanced tare", "Silky broth"],
    id: "restaurant-dish-menya-musashi",
    isSaved: true,
    locationLabel: "Ballard",
    name: "Spicy tonkotsu ramen",
    priceBand: "$$",
    rank: 2,
    restaurantName: "Menya Musashi",
    scoreLabel: "4.6 food quality",
    state: "default"
  }),
  DishExperienceCardSchema.parse({
    assetAltText: "Spicy tonkotsu ramen with scallions",
    canonicalDishSlug: "spicy-tonkotsu-ramen",
    distanceLabel: "2.1 mi",
    hasAsset: false,
    highlights: ["Generous portion", "Garlic-forward"],
    id: "restaurant-dish-danbo",
    isSaved: false,
    locationLabel: "Capitol Hill",
    name: "Spicy tonkotsu ramen",
    priceBand: "$$",
    rank: 3,
    restaurantName: "Ramen Danbo",
    scoreLabel: "4.4 food quality",
    state: "thin-data"
  })
];

function requireDemoCard(index: number): DishExperienceCard {
  const card = demoCards[index];

  if (!card) {
    throw new Error(`Missing demo card at index ${String(index)}`);
  }

  return card;
}

const primaryCard = requireDemoCard(0);
const savedCard = requireDemoCard(1);

export type MvpPageKey =
  | "home"
  | "search"
  | "ranking"
  | "detail"
  | "restaurant"
  | "review"
  | "contribute"
  | "report"
  | "match"
  | "saved";

export function findDemoCard(id: string): DishExperienceCard | undefined {
  return demoCards.find((card) => card.id === id);
}

type HeroAsset = { canonicalDishSlug: string; base: string; alt: string };

type MvpExperiencePageProps = {
  heroAsset?: HeroAsset;
  contributionForm?: ReactNode;
  restaurantHandle?: string;
  restaurantContext?: PublicCatalogRestaurantDto;
  page: MvpPageKey;
  signedIn?: boolean;
  detailCard?: DishExperienceCard;
  searchQuery?: string;
  missingPlaceEnabled?: boolean;
};

export function MvpExperiencePage({
  page,
  signedIn = false,
  detailCard,
  heroAsset,
  contributionForm,
  restaurantHandle,
  restaurantContext,
  searchQuery,
  missingPlaceEnabled = false
}: MvpExperiencePageProps) {
  return (
    <main className="mvp-shell">
      <SiteNav signedIn={signedIn} />
      {page !== "contribute" || !contributionForm ? (
        <p role="status" className="preview-notice">
          Design preview using sample data. Rankings, reviews and controls are illustrative.
        </p>
      ) : null}
      <div className="mvp-container">
        {page === "home" ? <HomePage signedIn={signedIn} heroAsset={heroAsset} /> : null}
        {page === "search" ? (
          <SearchPage
            signedIn={signedIn}
            query={searchQuery}
            missingPlaceEnabled={missingPlaceEnabled}
          />
        ) : null}
        {page === "ranking" ? <RankingPage signedIn={signedIn} /> : null}
        {page === "detail" ? (
          detailCard ? (
            <DetailPage signedIn={signedIn} card={detailCard} heroAsset={heroAsset} />
          ) : null
        ) : null}
        {page === "restaurant" ? (
          <RestaurantPage
            restaurantHandle={restaurantHandle}
            restaurantContext={restaurantContext}
          />
        ) : null}
        {page === "review" ? <ReviewPage signedIn={signedIn} /> : null}
        {page === "contribute" ? (
          <ContributionPage signedIn={signedIn} contributionForm={contributionForm} />
        ) : null}
        {page === "report" ? <ReportPage signedIn={signedIn} /> : null}
        {page === "match" ? <MatchPage /> : null}
        {page === "saved" ? <SavedPage signedIn={signedIn} /> : null}
      </div>
    </main>
  );
}

export function SiteNav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="site-nav">
      <Link className="brand" href="/">
        TasteApp
      </Link>
      <nav aria-label="Primary navigation">
        <Link href="/dishes">Search dishes</Link>
        <Link href="/dish-match">Group match</Link>
        <Link href="/contribute/directory">Directory</Link>
        <Link href={signedIn ? "/saved" : "/sign-in"}>{signedIn ? "Saved" : "Sign in"}</Link>
      </nav>
    </header>
  );
}

function HomePage({ signedIn, heroAsset }: { signedIn: boolean; heroAsset?: HeroAsset }) {
  return (
    <>
      <section className="hero-grid">
        <div>
          <p className="eyebrow">Dish-first discovery</p>
          <h1>Find food worth the trip.</h1>
          <p className="lede">
            TasteApp keeps the dish, food-quality rank, distance, and trust evidence in the first
            scan.
          </p>
          <SearchField />
        </div>
        <DishHero
          card={{ ...primaryCard, hasAsset: Boolean(heroAsset) }}
          size="large"
          asset={heroAsset}
        />
      </section>
      <section className="section-block" aria-labelledby="nearby-heading">
        <SectionHeading id="nearby-heading" eyebrow="Near you" title="Top dishes in your orbit" />
        <div className="card-grid">
          {demoCards.slice(0, 2).map((card) => (
            <RankCard card={card} key={card.id} />
          ))}
        </div>
        {!signedIn ? (
          <SignedOutNote action="Save a dish or write a review after you sign in." />
        ) : null}
      </section>
    </>
  );
}

function SearchPage({
  signedIn,
  query = "ramen",
  missingPlaceEnabled
}: {
  signedIn: boolean;
  query?: string;
  missingPlaceEnabled: boolean;
}) {
  const results = filterDemoDishes(demoCards, query);
  return (
    <section className="page-section">
      <SectionHeading eyebrow="Search" title="Canonical dishes, not noisy restaurant lists" />
      <form action="/dishes" method="get">
        <SearchField value={query} name="q" />
        <button type="submit">Search</button>
      </form>
      <div className="filter-row" aria-label="Search filters">
        <FilterChip label="Within 5 miles" selected />
        <FilterChip label="Best food quality" />
        <FilterChip label="Open now" />
      </div>
      {results.length ? (
        <>
          <p className="result-context">
            {results.length} sample results near Fremont. Distance filters narrow visibility; they
            do not silently change rank.
          </p>
          <div className="card-grid">
            {results.map((card) => (
              <RankCard card={card} key={card.id} />
            ))}
          </div>
        </>
      ) : (
        <div role="status">
          <p>No matching dishes in this preview. Try another search.</p>
          {missingPlaceEnabled && (
            <Link className="text-link" href="/suggest-place">
              Sorry we couldn’t find a match. Suggest a missing place for review.
            </Link>
          )}
        </div>
      )}
      {!signedIn ? (
        <SignedOutNote action="Browsing stays open. Sign in only when you save or review." />
      ) : null}
      <Link className="missing-dish-link" href={`/contribute?dish=${encodeURIComponent(query)}`}>
        <span aria-hidden="true">✦</span> Something tasty missing? <strong>Add a dish</strong>
      </Link>
    </section>
  );
}

function RankingPage({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="page-section">
      <SectionHeading eyebrow="Canonical dish" title="Best spicy tonkotsu ramen" />
      {process.env.NODE_ENV === "development" ? <DeviceSetup /> : null}
      <div className="filter-row">
        <FilterChip label="Food quality" selected />
        <FilterChip label="Within 5 miles" />
        <FilterChip label="Best value" />
      </div>
      <p className="result-context">
        Food-quality rank stays visible when you apply a distance filter.
      </p>
      <div className="stack-list">
        {demoCards.map((card) => (
          <RankCard card={card} key={card.id} />
        ))}
      </div>
      {!signedIn ? (
        <SignedOutNote action="Sign in to save this ranking or review a RestaurantDish." />
      ) : null}
    </section>
  );
}

function DetailPage({
  signedIn,
  card,
  heroAsset
}: {
  signedIn: boolean;
  card: DishExperienceCard;
  heroAsset?: HeroAsset;
}) {
  return (
    <section className="detail-layout">
      <DishHero card={card} size="large" asset={heroAsset} />
      <div>
        <p className="eyebrow">Dish detail</p>
        <h1>{card.name}</h1>
        <p className="subhead">
          {card.restaurantName} · {card.locationLabel}
        </p>
        <div className="score-line">
          {card.rank !== null ? <strong>#{card.rank}</strong> : null}
          <span>{card.scoreLabel ?? "Score unavailable"}</span>
          <span>{card.distanceLabel ?? "Distance unavailable"}</span>
          <span>{card.priceBand ?? "Price unavailable"}</span>
        </div>
        {card.highlights.length ? <p className="body-copy">{card.highlights.join(" · ")}</p> : null}
        <div className="chip-row">
          {card.state === "emerging" ? <Badge label="Emerging" tone="positive" /> : null}
          {card.state === "thin-data" ? <Badge label="Thin data" tone="info" /> : null}
          {card.highlights.length ? <Badge label="Sample evidence" tone="info" /> : null}
        </div>
        <div className="action-bar">
          <Link className="button button-primary" href={signedIn ? "/saved" : "/sign-in"}>
            {signedIn ? "Save dish" : "Sign in to save"}
          </Link>
          <Link className="button button-secondary" href="/reviews/new">
            Review
          </Link>
          <Link className="button button-quiet" href="/reports/new">
            Report
          </Link>
        </div>
      </div>
      <div className="review-panel">
        <SectionHeading eyebrow="Reviews" title="What people noticed" />
        <p className="body-copy">
          Taste, value, portion, temperature, and ingredient quality stay explicit so an average
          never hides the evidence.
        </p>
        <Link className="text-link" href="/reviews/new">
          Add your review
        </Link>
      </div>
    </section>
  );
}

export function filterRestaurantCards(
  cards: readonly DishExperienceCard[],
  restaurantName: string,
  locationLabel: string
) {
  return cards.filter(
    (card) => card.restaurantName === restaurantName && card.locationLabel === locationLabel
  );
}

function RestaurantPage({
  restaurantHandle,
  restaurantContext
}: {
  restaurantHandle?: string;
  restaurantContext?: PublicCatalogRestaurantDto;
}) {
  const name = restaurantContext?.name ?? "Kizuki Ramen & Izakaya";
  const location = restaurantContext?.location.name ?? "Fremont";
  const context = new URLSearchParams({
    ...(restaurantHandle ? { restaurant: restaurantHandle } : {}),
    name,
    location
  });
  return (
    <section className="page-section">
      <SectionHeading eyebrow="Restaurant" title={name} />
      <p className="subhead">{restaurantContext ? location : "Fremont · Seattle, WA"}</p>
      <div className="location-strip">
        <span className="badge badge-info">
          {restaurantContext?.chainCandidate
            ? "Multiple nearby locations"
            : restaurantContext
              ? "Selected location"
              : "1 location"}
        </span>
        <span>
          Known RestaurantDishes are listed below; this page never implies an overall Restaurant
          rank.
        </span>
      </div>
      <h2>Known dishes</h2>
      <div className="card-grid">
        {(restaurantContext ? [] : filterRestaurantCards(demoCards, name, location)).map((card) => (
          <RankCard card={card} key={card.id} />
        ))}
      </div>
      {restaurantContext && <p>Help complete the menu by adding a dish you tried.</p>}
      <Link className="missing-dish-link" href={`/contribute?${context}`}>
        <span aria-hidden="true">✦</span> Add a missing dish
      </Link>
      <Link className="quiet-link" href={`/contribute/directory?${context}`}>
        Suggest a correction
      </Link>
    </section>
  );
}

function ReviewPage({ signedIn }: { signedIn: boolean }) {
  return (
    <FormPage eyebrow="Review" title="Tell the next diner what mattered">
      {!signedIn ? (
        <SignedOutNote action="Sign in is required to submit a review. Your draft can stay visible." />
      ) : null}
      <div className="form-grid">
        <label>
          Taste
          <select defaultValue="">
            <option value="" disabled>
              Select a signal
            </option>
            <option>Excellent</option>
            <option>Good</option>
            <option>Needs work</option>
          </select>
        </label>
        <label>
          Value
          <select defaultValue="">
            <option value="" disabled>
              Select a signal
            </option>
            <option>Worth it</option>
            <option>Fair</option>
            <option>Not worth it</option>
          </select>
        </label>
        <label>
          Portion
          <select defaultValue="">
            <option value="" disabled>
              Select a signal
            </option>
            <option>Generous</option>
            <option>Balanced</option>
            <option>Light</option>
          </select>
        </label>
        <label>
          Temperature
          <select defaultValue="">
            <option value="" disabled>
              Select a signal
            </option>
            <option>Served right</option>
            <option>Too cool</option>
            <option>Too hot</option>
          </select>
        </label>
        <label className="full-field">
          What should another diner know?
          <textarea placeholder="Keep it specific and kind." rows={5} />
        </label>
      </div>
      <button className="button button-primary" disabled={!signedIn} type="button">
        Submit review
      </button>
    </FormPage>
  );
}

function ContributionPage({
  signedIn,
  contributionForm
}: {
  signedIn: boolean;
  contributionForm?: ReactNode;
}) {
  if (contributionForm)
    return signedIn ? (
      contributionForm
    ) : (
      <FormPage eyebrow="Contribute" title="Help complete the menu">
        <SignedOutNote action="Sign in before a contribution is submitted." />
      </FormPage>
    );
  return (
    <FormPage eyebrow="Contribute" title="Help complete the food graph">
      {!signedIn ? (
        <SignedOutNote action="Sign in before a contribution is submitted. New catalog facts begin unverified." />
      ) : null}
      {contributionForm ? (
        signedIn ? (
          contributionForm
        ) : null
      ) : (
        <>
          <div className="form-grid">
            <label>
              Contribution type
              <select defaultValue="Restaurant">
                <option>Restaurant</option>
                <option>Location</option>
                <option>Canonical Dish</option>
                <option>Menu Item</option>
                <option>RestaurantDish</option>
              </select>
            </label>
            <label>
              Name
              <input placeholder="What is missing?" />
            </label>
            <label className="full-field">
              Evidence or source
              <input placeholder="A menu, map link, or first-hand context" />
            </label>
          </div>
          <p className="form-help">
            Submission nudges are contextual. Duplicate candidates and unverified facts are surfaced
            before success.
          </p>
          <button className="button button-primary" disabled={!signedIn} type="button">
            Submit contribution
          </button>
        </>
      )}
    </FormPage>
  );
}

function ReportPage({ signedIn }: { signedIn: boolean }) {
  return (
    <FormPage eyebrow="Trust & safety" title="Report a problem with this dish">
      {!signedIn ? (
        <SignedOutNote action="Sign in to submit a report. Public browsing remains available." />
      ) : null}
      <div className="form-grid">
        <label>
          Reason
          <select defaultValue="">
            <option value="" disabled>
              Select a reason
            </option>
            <option>Wrong dish</option>
            <option>Wrong location</option>
            <option>Outdated menu</option>
            <option>Review integrity</option>
          </select>
        </label>
        <label className="full-field">
          Details
          <textarea placeholder="What should the review team verify?" rows={5} />
        </label>
      </div>
      <button className="button button-primary" disabled={!signedIn} type="button">
        Send report
      </button>
    </FormPage>
  );
}

function MatchPage() {
  return (
    <section className="page-section narrow-page">
      <SectionHeading eyebrow="Group dish match" title="Find a place for multiple dishes" />
      <p className="body-copy">
        Full matches lead. Partial matches stay secondary and are labeled so a convenience choice
        never pretends to be a perfect match.
      </p>
      <div className="match-card">
        <Badge label="Full match" tone="positive" />
        <h2>Spicy tonkotsu ramen</h2>
        <p>Example only. A full match compares a place across the selected dishes.</p>
        <Link className="button button-primary" href="/dishes?q=spicy%20tonkotsu%20ramen">
          See ranking
        </Link>
      </div>
      <div className="match-card match-card-muted">
        <Badge label="Partial match" tone="info" />
        <h2>Shoyu ramen</h2>
        <p>Shown after full matches with the partial-match label intact.</p>
      </div>
    </section>
  );
}

function SavedPage({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="page-section">
      <SectionHeading
        eyebrow="Saved"
        title={signedIn ? "Your saved dishes" : "Save dishes after sign in"}
      />
      {signedIn ? (
        <RankCard card={savedCard} />
      ) : (
        <SignedOutNote action="Sign in to keep a short list of dishes worth revisiting." />
      )}
    </section>
  );
}

function FormPage({
  children,
  eyebrow,
  title
}: {
  children: ReactNode;
  eyebrow: string;
  title: string;
}) {
  return (
    <section className="page-section narrow-page">
      <SectionHeading eyebrow={eyebrow} title={title} />
      {children}
    </section>
  );
}

function SectionHeading({ eyebrow, id, title }: { eyebrow?: string; id?: string; title: string }) {
  return (
    <div className="section-heading">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h2 id={id}>{title}</h2>
    </div>
  );
}

export function RankCard({
  card,
  reviewCount,
  convenienceRank,
  selected,
  onSelect
}: {
  card: DishExperienceCard;
  reviewCount?: number;
  convenienceRank?: number;
  selected?: boolean;
  onSelect?: () => void;
}) {
  return (
    <article className="rank-card">
      <DishHero card={card} size="small" />
      <div className="rank-card-body">
        <div className="rank-card-heading">
          <div>
            <h3>{card.name}</h3>
            <p>
              {card.restaurantName} · {card.locationLabel}
            </p>
          </div>
          {reviewCount !== undefined ? null : card.rank ? (
            <strong className="rank-number">#{card.rank}</strong>
          ) : null}
        </div>
        <div className="meta-line">
          {reviewCount !== undefined && (
            <>
              {reviewCount > 0 && card.rank && <strong>Food Quality #{card.rank}</strong>}
              {reviewCount > 0 && card.distanceLabel && convenienceRank && (
                <strong>Convenience #{convenienceRank}</strong>
              )}
              <span>
                {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
              </span>
            </>
          )}
          {reviewCount !== 0 && <span>{card.scoreLabel ?? "Score unavailable"}</span>}
          <span>{card.distanceLabel ?? "Distance unavailable"}</span>
          <span>{card.priceBand ?? "Price unavailable"}</span>
        </div>
        <div className="chip-row">
          {card.state === "emerging" ? <Badge label="Emerging" tone="positive" /> : null}
          {card.state === "thin-data" ? <Badge label="Thin data" tone="info" /> : null}
          {card.isSaved ? <Badge label="Saved" tone="info" /> : null}
        </div>
        <p className="highlights">{card.highlights.join(" · ")}</p>
        {onSelect ? (
          <button
            type="button"
            className="button button-secondary"
            aria-pressed={selected}
            onClick={onSelect}
            aria-label={`${selected ? "Selected" : "Select dish"} ${card.name} at ${card.restaurantName}`}
          >
            {selected ? "Selected" : "Select dish"}
          </button>
        ) : (
          <Link
            className="text-link"
            aria-label={`View dish detail for ${card.name} at ${card.restaurantName}`}
            href={`/restaurant-dishes/${card.id}`}
          >
            View dish detail
          </Link>
        )}
      </div>
    </article>
  );
}

function DishHero({
  card,
  size,
  asset
}: {
  card: DishExperienceCard;
  size: "small" | "large";
  asset?: HeroAsset;
}) {
  return (
    <div className={`dish-hero dish-hero-${size}`}>
      <div className="fallback-art" aria-hidden="true">
        <span className="fallback-plate" />
        <span className="fallback-dish" />
        <span className="fallback-highlight" />
      </div>
      {card.hasAsset && asset?.canonicalDishSlug === card.canonicalDishSlug ? (
        <HeroImage key={asset.base} base={asset.base} alt={asset.alt} />
      ) : null}
    </div>
  );
}

function Badge({ label, tone }: { label: string; tone: "positive" | "info" | "gold" | "error" }) {
  return <span className={`badge badge-${tone}`}>{label}</span>;
}

function SignedOutNote({ action }: { action: string }) {
  return (
    <p className="state-note state-note-info">
      <strong>Signed-out browsing:</strong> {action}
    </p>
  );
}

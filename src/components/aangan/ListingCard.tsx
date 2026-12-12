"use client";

import { useTranslations } from "next-intl";
import { ListingCardView, type ListingCardProps } from "./ListingCardView";

export { MIN_REVIEWS_FOR_AVERAGE, displayRating, type ListingCardData } from "./ListingCardView";

/** ListingCard for client screens (host preview, claim, gallery). The server-rendered feed uses ListingCardView. */
export function ListingCard(props: ListingCardProps) {
  const t = useTranslations("listing");
  return <ListingCardView t={t} {...props} />;
}

export function Stars({ rating }: { readonly rating: number }) {
  return <span className="stars" role="img" aria-label={`${rating} sur 5`}>{"★".repeat(rating)}<span className="stars-off">{"★".repeat(5 - rating)}</span></span>;
}

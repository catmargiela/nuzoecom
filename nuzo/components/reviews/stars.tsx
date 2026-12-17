interface StarsProps {
  /** Rating from 0 to 5; halves are rounded to the nearest star. */
  rating: number;
  className?: string;
  /** Set when the rating is already written next to the stars, so it is not read twice. */
  decorative?: boolean;
}

/** Five stars, the first `rating` filled (★) and the others outlined (☆); the value is read out as text. */
export function Stars({ rating, className = "", decorative = false }: StarsProps) {
  const filled = Math.round(rating);
  const glyphs = [1, 2, 3, 4, 5].map((star) => (star <= filled ? "★" : "☆")).join("");
  return decorative ? (
    <span aria-hidden="true" className={`text-mauve-deep ${className}`}>{glyphs}</span>
  ) : (
    <span role="img" aria-label={`Note : ${rating.toLocaleString("fr-FR")} sur 5`} className={`text-mauve-deep ${className}`}>
      <span aria-hidden="true">{glyphs}</span>
    </span>
  );
}

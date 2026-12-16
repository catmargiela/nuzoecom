/**
 * Address suggestions from the French national address base (BAN), served by
 * the IGN Géoplateforme. Free, no key, CORS open; France only.
 * Docs: https://geoservices.ign.fr/documentation/services/services-geoplateforme/geocodage
 */
const ENDPOINT = "https://data.geopf.fr/geocodage/search";

/** The API needs at least 3 characters to answer. */
export const MIN_QUERY_LENGTH = 3;

export interface AddressSuggestion {
  /** Street part, e.g. "12 Rue de la Paix". */
  readonly street: string;
  readonly postalCode: string;
  readonly city: string;
  /** Full line shown in the list, e.g. "12 Rue de la Paix 75002 Paris". */
  readonly label: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const str = (record: Record<string, unknown>, key: string): string => {
  const value = record[key];
  return typeof value === "string" ? value : "";
};

/** Keeps only the features that carry a street, a postal code and a city. */
function toSuggestion(feature: unknown): AddressSuggestion | null {
  if (!isRecord(feature) || !isRecord(feature.properties)) return null;
  const props = feature.properties;
  const suggestion = {
    street: str(props, "name"),
    postalCode: str(props, "postcode"),
    city: str(props, "city"),
    label: str(props, "label"),
  };
  return suggestion.street && suggestion.postalCode && suggestion.city && suggestion.label ? suggestion : null;
}

/** Up to 5 matching French addresses; throws on network or HTTP errors. */
export async function searchFrenchAddresses(query: string, signal: AbortSignal): Promise<readonly AddressSuggestion[]> {
  const params = new URLSearchParams({ q: query, autocomplete: "1", limit: "5", index: "address" });
  const response = await fetch(`${ENDPOINT}?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`Address search failed: HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body.features)) return [];
  return body.features.map(toSuggestion).filter((s): s is AddressSuggestion => s !== null);
}

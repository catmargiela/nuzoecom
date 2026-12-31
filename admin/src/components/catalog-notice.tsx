import { Banner } from "./ui";

/** To remove once the storefront reads its catalog from the API. */
export function CatalogNotice() {
  return <Banner tone="info" title="Pas encore relié à la boutique">Les produits, collections et stocks modifiés ici ne changent pas encore ce que voient les clients.</Banner>;
}

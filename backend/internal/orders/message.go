package orders

import (
	"fmt"
	"net/url"
	"strings"

	"nuzo/backend/internal/mail"
)

// announcements are the changes worth an e-mail to the customer.
var announcements = map[Status]string{
	shipped:   "Votre commande a été expédiée.",
	delivered: "Votre commande a été livrée.",
	returned:  "Nous avons bien reçu votre retour.",
	refunded:  "Votre remboursement a été effectué.",
	cancelled: "Votre commande a été annulée.",
}

func statusMessage(order Order, in StatusInput, siteURL, shopAddress string) (mail.Message, bool) {
	text, ok := announcements[in.To]
	if !ok {
		return mail.Message{}, false
	}
	if in.From == returnRequested && in.To == delivered {
		text = "Votre demande de retour n’a pas été acceptée."
	}
	lines := []string{"Bonjour " + order.CustomerName + ",", "", fmt.Sprintf("Commande n° %d : %s", order.Number, text)}
	if in.Note != "" {
		lines = append(lines, "", in.Note)
	}
	if in.To == shipped {
		tracking := "Numéro de suivi : " + in.TrackingNumber
		if in.Carrier != "" {
			tracking += " (" + in.Carrier + ")"
		}
		lines = append(lines, "", tracking)
	}
	// Orders without an account cannot be opened on the site.
	if order.AccountEmail != nil && siteURL != "" {
		if link, err := url.JoinPath(siteURL, "compte", "commandes", order.ID); err == nil {
			lines = append(lines, "", "Suivre votre commande : "+link)
		}
	}
	lines = append(lines, "", "À très vite,", "L’équipe NUZO", shopAddress)
	return mail.Message{To: order.Email, Subject: fmt.Sprintf("NUZO · Commande n° %d", order.Number), Body: strings.Join(lines, "\n")}, true
}

# Tap to Pay: Antrag bei Apple (Domenic stellt ihn selbst)

Stand 08.12.2026. Die App 1.2 hat den Tap-to-Pay-Bildschirm schon. Echte Kartenzahlung geht erst, wenn Apple die Berechtigung erteilt
und Stripe Terminal im Stripe-Konto freigeschaltet ist. Bis dahin zeigt die App einen ehrlichen Hinweis und den Weg „Zahlungslink senden“.

## Wo

1. developer.apple.com → Account → anmelden mit dem Konto von Team 5WPPC8669J (Kontoinhaber, nur der darf das).
2. Seite „Tap to Pay on iPhone“ → „Request entitlement“ (Formular „Tap to Pay on iPhone Entitlement Request“).
3. Danach kommt eine Mail von Apple. Erst wenn die Berechtigung für die App-ID `de.tattoofin.app` erteilt ist, bauen wir das Stripe-Terminal-Paket ein.

## Antworten für das Formular (zum Einfügen)

- **App name:** Tattoofin
- **Bundle ID:** de.tattoofin.app
- **Payment Service Provider (PSP):** Stripe (Stripe Terminal SDK, Tap to Pay on iPhone)
- **Countries:** Germany (später ggf. Austria, Denmark)
- **Merchant type:** Tattoo studios (small businesses, 1–10 employees). Each studio is its own merchant with its own Stripe account (Stripe Connect).
- **Use case (English):**
  Tattoofin is a payment app for tattoo studios in Germany. Studios use it to take deposits and full payments from their customers.
  Today they send a payment link. With Tap to Pay on iPhone, the studio owner or an employee can accept a contactless card,
  Apple Pay or Google Pay payment directly in the studio when the customer is standing at the counter, without extra hardware.
  The amount is entered in the app's checkout screen; the payment is processed by Stripe Terminal. Receipts are shared from the app.
- **Expected volume:** Start with about 20–50 studios, typical payment 100–1,500 EUR, a few payments per studio per day.
- **Who uses it:** The studio owner and staff members who are signed in to the studio's account on their own iPhone.
- **Will you follow Apple's Tap to Pay on iPhone marketing and UX guidelines?** Yes. The app shows Apple's payment screen,
  explains the feature on first use and uses the official naming.

## Was danach noch zu tun ist (Technik, macht der App-Chat)

- Stripe: Terminal / Tap to Pay im Stripe-Konto aktivieren, Webhook-Ereignisse `payment_intent.*` bei beiden Webhook-Zugängen abonnieren.
- App: Stripe-Terminal-Paket (SPM) einbauen, Berechtigung `com.apple.developer.proximity-reader.payment.acceptance` eintragen,
  `TapToPayDienst.echtVerfuegbar` auf true, mit echtem iPhone testen (Simulator kann kein Tap to Pay).
- Server ist schon vorbereitet: `POST /api/app/terminal/token`, `POST /api/app/terminal/zahlung`.

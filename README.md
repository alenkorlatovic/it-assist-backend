# it-assist-backend
Backend za aplikaciju IT Assist
## Lokalno pokretanje

U terminalu, iz mape `it-assist-backend`, pokreni node --env-file=.env server.js.
Ostavi terminal otvoren i u pregledniku otvori http://127.0.0.1:3000/api/prijave.
## Probni računi

Probne račune priprema osoba koja pokreće projekt pomoću skripte
`seed-korisnika.js`. Skripta čita lozinku iz varijable
`TEST_KORISNIK_LOZINKA`. Lozinka mora imati barem 15 znakova.

| Račun | Uloga u testiranju |
| --- | --- |
| zaposlenik@example.com | Prijavljuje kvar. Kad je kvar riješen, može zatvoriti svoju prijavu ili je vratiti u rad. |
| tehnicar@example.com | Preuzima otvorenu prijavu i označava je kao riješenu. |
| tehnicar2@example.com | Služi za provjeru da dva tehničara ne mogu preuzeti istu prijavu. |

Za stvaranje drugog tehničara pokreni:
`node --env-file=.env .\seed-korisnika.js --tehnicar --drugi`

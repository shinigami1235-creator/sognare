# Sognare table ordering

Guests scan the QR code on their table to see the menu, order and follow the bill. The kitchen, the waiters and the manager work on `staff.html`.

- Guest page: https://shinigami1235-creator.github.io/sognare/table/ (each QR code adds its table's code)
- Staff page: https://shinigami1235-creator.github.io/sognare/table/staff.html

## Setting up a tablet

1. Open the staff page on the tablet and type a name such as "Kitchen tablet".
2. On the supervisor's phone, open the Log Book, press Sync and approve the code shown on the tablet.
3. Press Kitchen or Waiter, then press Turn on sound. Press it again each time the page is opened since browsers keep sound off until someone taps.

A supervisor device also gets the Manager tab.

## Printing the QR codes

Open Manager, then Tables and QR codes and press Print all. Six codes fit on an A4 page with cut lines. Add tables on the same screen.

## Changing the menu

Open Manager, then Menu. Each change shows on guests' phones within seconds.

- Add an item: type the name, description, price and section, then choose a photo.
- Edit: change any of these, replace or remove the photo, mark it sold out or move it on the menu.
- Take off the menu hides an item. It stays under Off the menu, where Put back returns it.
- A new section appears when an item is saved with a new section name.
- Orders already sent keep their old price.
- A drink that is also in Sognare Sales takes its new price when the price changes there. A price changed here stays here.

## A table from start to end

1. A guest scans the code. The waiter's screen shows that the table opened. Press Guests are here. When nobody is there, open the table and press Close without payment.
2. The order goes straight to the kitchen. The chef presses Received, then Ready for pickup.
3. The waiter brings the food and presses Delivered. Only delivered items are on the bill.
4. The guest asks for the bill. The waiter checks senior citizen and PWD IDs and types the number of guests, seniors and PWDs.
5. The waiter takes cash, GCash or card and presses Mark as paid. The sale also appears in Sognare Sales under the device name Restaurant.

## How the bill is counted

- Food total / guests x seniors and PWDs x 20% is taken off.
- The 10% service charge is added to the amount after the discount. Manager, then Settings, changes the rate and how it is counted.
- VAT is off. Turning it on in Settings takes VAT off the shares of seniors and PWDs before the 20%.

## For whoever changes the code

- `supabase/table.sql` holds the tables and every rule. Run it after the Log Book's `logbook.sql` and the sales app's `sales.sql`. Running it again is safe.
- Guests and staff reach the data only through the `tb_` functions. Money is whole centavos.
- Test on a local Postgres with those three files loaded, never with made-up sales on the live project. In a folder with `pg` installed: `node table/test/server.mjs 8123`, then `node table/test/rules.mjs 8123` on an empty database.

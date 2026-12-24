# Project rules

## Admin list pages must look the same

Every admin list page (`/users`, `/blogs`, `/roles`, `/permissions`, `/plans`, `/enquiries`, `/logs`) follows the layout of `app/(protected)/(admin)/users/page.tsx`. Copy it, do not invent a new one.

* Outer wrappers: `flex flex-1 flex-col` > `@container/main flex flex-1 flex-col gap-2` > `flex flex-col gap-4 py-4 md:gap-6 md:py-6`. Each block inside uses `px-4 lg:px-6`.
* Breadcrumb first: Dashboard / Page name.
* Header row: `h1` with `text-2xl font-semibold` and a `text-sm text-muted-foreground` subtitle on the left. On the right: the **Filters dialog button** first, then the primary action (such as Add). Never put filters in a form above the table.
* Filters open in a dialog: Filter title, fields, Reset and Apply Filters. Show the active filter count on the button.
* Table inside `border rounded-lg`. Empty row text: "No X found..." or "No X match the current filters."
* Footer: "Showing a to b of N things", "Items per page" select (10, 20, 50, 100), Previous / Page x of y / Next.
* Lists that load from the server through URL params (no client state) reuse `components/list-filters.tsx`, `components/list-pagination.tsx` and `lib/list-url.ts`. Lists with client state follow `users/page.tsx` and its `filters.tsx`.
* Dates use `formatDate` from `lib/utils`.

## Keep .env and .env.example the same

Every variable the app reads is listed in `.env.example`, and also in your local `.env`, so you can see what is available. When you add a variable, add it to both. `npm run env:check` lists the differences, and `npm run env:check -- --fix` rewrites `.env` in the layout of `.env.example`: your values stay, missing ones are added, the old file is saved as `.env.backup`. In `.env.example`, put a new variable in the section it belongs to, never at the bottom.

## Use the library that is already installed

Before you build an input, validator, picker, table or any helper by hand, check `package.json` and `components/ui/`. If the project already has a library or a wrapper for it, use that. Do not write a second version.

* Phone numbers: `PhoneInput` from `components/ui/phone-input.tsx` for the field and `isValidPhoneNumber` from `react-phone-number-input` for validation. This applies to every form, including public ones (contact form), and to the shared zod schemas used by server actions. Never use `<Input type="tel">` or a phone regex.
* Search the code for how an existing page does it first (for example `app/(protected)/(admin)/users/new/page.tsx` for phone) and copy that.
* If you must pick a new library, tell the user why the installed one does not work.

## Run the app with `npm run docker:dev` while developing

The app on `localhost:3000` is only worth looking at when it runs the code you are editing. While developing, run it with hot reload:

* Start it with `npm run docker:dev`. It mounts the project folder into the container, so saving a file updates the browser after a few seconds. It applies migrations and creates the first admin on start, like production.
* `npm run docker:up` builds a production image. It shows the code as it was at the last build, so it does **not** show new edits. Use it only for a final production check, and rebuild it before you look at it.
* Before you test a change in the browser, run `docker ps`. If the app container is the production one, run `npm run docker:down` and then `npm run docker:dev`. Do not report a change as working from a stale container.
* `docker:dev` uses the same port as production (`APP_PORT` in `.env`, 3000 by default), so only one of the two runs at a time. Do not stop or use ports that belong to something else.
* After you change dependencies in `package.json`, run `npm run docker:dev` again (it rebuilds the image). `NEXT_PUBLIC_*` values are fixed when an image is built, so changing them also needs a restart.

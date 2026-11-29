# The Reading Room

A simple React library dashboard. Book, member, and loan records are loaded from and saved to MockAPI.

## Connect MockAPI

1. The app uses the `todos` resource from the supplied MockAPI project.
2. Open the `.env` file in the project root.
3. Check that the project base URL is set:

   ```env
   VITE_API_BASE_URL=https://your-project.mockapi.io/api/v1
   ```

4. Restart the Vite dev server after changing `.env`.

Books, members, and loans are saved in that resource with a `recordType` value of `book`, `member`, or `loan`. This lets the app use the existing endpoint without creating more MockAPI resources.

The app uses these fields:

- **books:** `recordType`, `title`, `author`, `category`, `isbn`, `totalCopies`
- **members:** `recordType`, `name`, `email`, `phone`
- **loans:** `recordType`, `bookId`, `memberId`, `borrowedAt`, `dueDate`, `returnedAt`

MockAPI creates each record's `id`. A loan is active while `returnedAt` is empty; overdue status is calculated from its due date. Available copies are calculated from the total copies and current loans.

## Run locally

1. Install Node.js.
2. Run `npm install`.
3. Run `npm run dev` and open the local URL Vite prints in the terminal.

Run `npm run build` to create a production build in `dist`.

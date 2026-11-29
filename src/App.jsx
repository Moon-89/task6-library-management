import React, { useEffect, useState } from "react";

const API_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
const views = {
  dashboard: "Dashboard",
  books: "Books",
  members: "Members",
  loans: "Borrow & return"
};
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
};
const isActiveLoan = (loan) => !loan.returnedAt;
const isOverdue = (loan) => isActiveLoan(loan) && loan.dueDate < today();

async function request(resource, id, options = {}) {
  if (!API_URL) throw new Error("Set VITE_API_BASE_URL in your .env file, then restart the app.");

  let response;
  try {
    response = await fetch(`${API_URL}/${resource}${id == null ? "" : `/${encodeURIComponent(id)}`}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers }
    });
  } catch {
    throw new Error("Could not reach MockAPI. Check your connection and project URL.");
  }
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`MockAPI returned ${response.status}${details ? `: ${details.slice(0, 180)}` : "."}`);
  }
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

function BookInfo({ book }) {
  const tone = Number(String(book.id || "").slice(-1)) % 4;
  return (
    <span className="book-cell">
      <span className={`cover tone-${tone}`}>{(book.title || "?").trim().charAt(0).toUpperCase()}</span>
      <span><span className="book-title">{book.title}</span><span className="book-meta">{book.author}</span></span>
    </span>
  );
}

function MemberInfo({ member }) {
  const initials = (member.name || "?").split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  return (
    <span className="member-cell">
      <span className="avatar">{initials}</span>
      <span><span className="member-name">{member.name}</span><span className="member-email">{member.email}</span></span>
    </span>
  );
}

function Table({ headers, children }) {
  return (
    <div className="section-card content-card">
      <div className="table-wrap">
        <table>
          <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div>
      {action}
    </div>
  );
}

function SettingsNotice() {
  return (
    <div className="helper-banner">
      Add your MockAPI project URL to <code>VITE_API_BASE_URL</code> in the <code>.env</code> file.
    </div>
  );
}

function EmptyRow({ columns, children }) {
  return <tr><td className="table-empty" colSpan={columns}>{children}</td></tr>;
}

function Modal({ modal, books, members, onClose, onSubmit }) {
  const [values, setValues] = useState(() => {
    if (modal.type === "book") return { title: modal.record?.title || "", author: modal.record?.author || "", category: modal.record?.category || "", isbn: modal.record?.isbn || "", totalCopies: modal.record?.totalCopies ?? 1 };
    if (modal.type === "member") return { name: modal.record?.name || "", email: modal.record?.email || "", phone: modal.record?.phone || "" };
    return { bookId: "", memberId: "", dueDate: "" };
  });
  const [saving, setSaving] = useState(false);
  const editing = Boolean(modal.record?.id);
  const title = modal.type === "book" ? `${editing ? "Edit" : "Add"} a book`
    : modal.type === "member" ? `${editing ? "Edit" : "Add"} a member`
      : "Borrow a book";
  const eyebrow = modal.type === "book" ? "BOOK DETAILS"
    : modal.type === "member" ? "READER DETAILS"
      : "NEW CHECKOUT";
  const submitLabel = modal.type === "loans" ? "Check out book"
      : editing ? `Save ${modal.type}` : `Add ${modal.type}`;

  const change = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  const input = (label, name, type = "text", required = true, extra = {}) => (
    <div className="field" key={name}>
      <label htmlFor={`field-${name}`}>{label}</label>
      <input id={`field-${name}`} name={name} type={type} value={values[name]} onChange={change} required={required} {...extra} />
    </div>
  );
  const select = (label, name, options, placeholder) => (
    <div className="field" key={name}>
      <label htmlFor={`field-${name}`}>{label}</label>
      <select id={`field-${name}`} name={name} value={values[name]} onChange={change} required>
        <option value="">{placeholder}</option>
        {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>
    </div>
  );

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit(modal, values);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <form onSubmit={submit}>
          <div className="dialog-heading">
            <div><p className="eyebrow">{eyebrow}</p><h2 id="dialog-title">{title}</h2></div>
            <button type="button" className="icon-button dialog-close" onClick={onClose} aria-label="Close dialog">×</button>
          </div>
          <div className="dialog-fields">
            {modal.type === "book" && <>
              {input("Title", "title")}
              {input("Author", "author")}
              {input("Category", "category")}
              {input("ISBN", "isbn", "text", false)}
              {input("Total copies", "totalCopies", "number", true, { min: "1", step: "1" })}
            </>}
            {modal.type === "member" && <>
              {input("Full name", "name")}
              {input("Email address", "email", "email")}
              {input("Phone number", "phone", "tel", false)}
            </>}
            {modal.type === "loans" && <>
              {select("Choose a book", "bookId", books.map((book) => ({ value: book.id, label: `${book.title} — ${book.available} available` })), "Select a book")}
              {select("Choose a member", "memberId", members.map((member) => ({ value: member.id, label: member.name })), "Select a member")}
              {input("Due date", "dueDate", "date")}
            </>}
          </div>
          <div className="dialog-actions">
            <button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : submitLabel}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState("dashboard");
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const records = await request("todos");
        if (!Array.isArray(records)) throw new Error("MockAPI should return a list of records.");
        if (!cancelled) {
        setBooks(records.filter((record) => record.recordType === "book"));
        setMembers(records.filter((record) => record.recordType === "member"));
        setLoans(records.filter((record) => record.recordType === "loan"));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Could not load library records.");
          setBooks([]);
          setMembers([]);
          setLoans([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [reloadKey]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeLoans = loans.filter(isActiveLoan);
  const findBook = (id) => books.find((book) => String(book.id) === String(id));
  const findMember = (id) => members.find((member) => String(member.id) === String(id));
  const availableCopies = (book) => Math.max(0, Number(book.totalCopies || 0) - activeLoans.filter((loan) => String(loan.bookId) === String(book.id)).length);
  const refresh = () => setReloadKey((key) => key + 1);
  const notify = (message, isError = false) => setToast({ message, isError });
  const openModal = (type, record = null) => setModal({ type, record });

  async function saveModal(currentModal, values) {
    try {
      if (currentModal.type === "book") {
        const totalCopies = Number(values.totalCopies);
        if (!Number.isInteger(totalCopies) || totalCopies < 1) throw new Error("Total copies must be a whole number greater than zero.");
        const activeForBook = activeLoans.filter((loan) => String(loan.bookId) === String(currentModal.record?.id)).length;
        if (totalCopies < activeForBook) throw new Error(`This book has ${activeForBook} active loan${activeForBook === 1 ? "" : "s"}. Total copies cannot be lower than that.`);
        const payload = { recordType: "book", title: values.title.trim(), author: values.author.trim(), category: values.category.trim(), isbn: values.isbn.trim(), totalCopies };
        await request("todos", currentModal.record?.id, { method: currentModal.record ? "PUT" : "POST", body: JSON.stringify(payload) });
        notify(currentModal.record ? "Book details updated." : "A new book joined the shelves.");
      } else if (currentModal.type === "member") {
        const payload = { recordType: "member", name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim() };
        await request("todos", currentModal.record?.id, { method: currentModal.record ? "PUT" : "POST", body: JSON.stringify(payload) });
        notify(currentModal.record ? "Member details updated." : "A new member joined the library.");
      } else {
        if (values.dueDate < today()) throw new Error("The due date can’t be in the past.");
        await request("todos", null, { method: "POST", body: JSON.stringify({ recordType: "loan", bookId: values.bookId, memberId: values.memberId, borrowedAt: today(), dueDate: values.dueDate, returnedAt: "" }) });
        notify("Book checked out. Happy reading!");
      }
      setModal(null);
      refresh();
    } catch (saveError) {
      notify(saveError.message || "That change couldn’t be saved.", true);
    }
  }

  async function removeRecord(resource, record) {
    if (!record) return;
    const hasActiveLoans = resource === "books"
      ? activeLoans.some((loan) => String(loan.bookId) === String(record.id))
      : activeLoans.some((loan) => String(loan.memberId) === String(record.id));
    if (hasActiveLoans) {
      notify(`Return this ${resource === "books" ? "book" : "member"}’s borrowed books before deleting it.`, true);
      return;
    }
    const label = resource === "books" ? record.title : record.name;
    if (!window.confirm(`Delete “${label}”? This can’t be undone.`)) return;
    try {
      await request("todos", record.id, { method: "DELETE" });
      notify(`${resource === "books" ? "Book" : "Member"} deleted.`);
      refresh();
    } catch (removeError) {
      notify(removeError.message || "Could not delete that record.", true);
    }
  }

  async function returnLoan(loan) {
    try {
      await request("todos", loan.id, { method: "PUT", body: JSON.stringify({ ...loan, returnedAt: today() }) });
      notify("Book returned. Thanks for keeping the shelves moving.");
      refresh();
    } catch (returnError) {
      notify(returnError.message || "Could not record this return.", true);
    }
  }

  function navigate(nextView) {
    setView(nextView);
    setSearch("");
  }

  const topAddAction = () => {
    if (view === "members") openModal("member");
    else if (view === "loans") openBorrowModal();
    else openModal("book");
  };
  const openBorrowModal = () => {
    if (!books.some((book) => availableCopies(book) > 0)) {
      notify("There are no available books to borrow right now.", true);
      return;
    }
    if (!members.length) {
      notify("Add a member before checking out a book.", true);
      return;
    }
    openModal("loans");
  };

  const filteredBooks = books.filter((book) => [book.title, book.author, book.category].some((value) => String(value || "").toLowerCase().includes(search.trim().toLowerCase())));
  const sortedLoans = [...loans].sort((a, b) => String(b.borrowedAt).localeCompare(String(a.borrowedAt)));
  const status = (loan) => loan.returnedAt
    ? <span className="status returned">Returned</span>
    : isOverdue(loan) ? <span className="status overdue">Overdue</span> : <span className="status">Borrowed</span>;

  function loanRows(items, includeActions = false) {
    if (!items.length) return <EmptyRow columns={includeActions ? 6 : 5}>Nothing here yet — your next chapter starts soon.</EmptyRow>;
    return items.map((loan) => {
      const book = findBook(loan.bookId);
      const member = findMember(loan.memberId);
      return (
        <tr key={loan.id}>
          <td>{book ? <BookInfo book={book} /> : <span className="book-title">Book no longer listed</span>}</td>
          <td>{member ? <MemberInfo member={member} /> : <span className="member-name">Member no longer listed</span>}</td>
          <td>{formatDate(loan.borrowedAt)}</td><td>{formatDate(loan.dueDate)}</td><td>{status(loan)}</td>
          {includeActions && <td><div className="row-actions">{!loan.returnedAt && <button className="small-action" onClick={() => returnLoan(loan)}>Return</button>}</div></td>}
        </tr>
      );
    });
  }

  function renderDashboard() {
    const overdue = activeLoans.filter(isOverdue);
    const recent = [...loans].sort((a, b) => String(b.borrowedAt).localeCompare(String(a.borrowedAt))).slice(0, 5);
    return (
      <>
        <div className="dashboard-banner">
          <div className="banner-copy">
            <p className="eyebrow">YOUR LITTLE CORNER OF STORIES</p>
            <h1>A good book makes<br />any day better.</h1>
            <p>Keep your shelves in order and your readers coming back for more.</p>
            <button className="button banner-button" onClick={() => navigate("books")}>Explore your books <span>→</span></button>
          </div>
        </div>
        {!API_URL && <SettingsNotice />}
        <div className="stats-grid">
          <Stat label="Total books" value={books.length} icon="▤" />
          <Stat label="Total members" value={members.length} icon="♙" />
          <Stat label="Borrowed books" value={activeLoans.length} icon="↗" />
          <Stat label="Overdue books" value={overdue.length} icon="⌛" />
        </div>
        <section>
          <div className="section-heading section-card" style={{ borderRadius: "9px 9px 0 0" }}>
            <div><h2>Recent activity</h2><p>A quick look at the latest checkouts</p></div>
            <button className="text-button" onClick={() => navigate("loans")}>All borrowing activity →</button>
          </div>
          <Table headers={["BOOK", "MEMBER", "BORROWED", "DUE DATE", "STATUS"]}>{loanRows(recent)}</Table>
        </section>
      </>
    );
  }

  function renderBooks() {
    return (
      <>
        <PageHeading eyebrow="YOUR COLLECTION" title="Books" subtitle="A well-loved shelf is always growing." action={<button className="button button-primary" onClick={() => openModal("book")}>＋ Add a book</button>} />
        {!API_URL && <SettingsNotice />}
        <div className="toolbar">
          <label className="search-box"><span aria-hidden="true">⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, author, or category…" aria-label="Search books" /></label>
          <span className="count-label">{filteredBooks.length} {filteredBooks.length === 1 ? "book" : "books"}</span>
        </div>
        <Table headers={["BOOK", "CATEGORY", "ISBN", "AVAILABLE", "ACTIONS"]}>
          {filteredBooks.length ? filteredBooks.map((book) => (
            <tr key={book.id}>
              <td><BookInfo book={book} /></td><td><span className="tag">{book.category || "Uncategorized"}</span></td>
              <td>{book.isbn || "—"}</td><td>{availableCopies(book)} / {Number(book.totalCopies || 0)}</td>
              <td><div className="row-actions"><button className="small-action" onClick={() => openModal("book", book)}>Edit</button><button className="small-action delete" onClick={() => removeRecord("books", book)}>Delete</button></div></td>
            </tr>
          )) : <EmptyRow columns={5}>{search ? "No books match that search." : "No books have been added yet."}</EmptyRow>}
        </Table>
      </>
    );
  }

  function renderMembers() {
    return (
      <>
        <PageHeading eyebrow="OUR READERS" title="Members" subtitle="The people who make this library special." action={<button className="button button-primary" onClick={() => openModal("member")}>＋ Add a member</button>} />
        {!API_URL && <SettingsNotice />}
        <div className="toolbar"><span className="count-label">{members.length} {members.length === 1 ? "member" : "members"}</span></div>
        <Table headers={["MEMBER", "PHONE", "BOOKS OUT", "ACTIONS"]}>
          {members.length ? members.map((member) => {
            const borrowed = activeLoans.filter((loan) => String(loan.memberId) === String(member.id)).length;
            return (
              <tr key={member.id}>
                <td><MemberInfo member={member} /></td><td>{member.phone || "—"}</td><td>{borrowed}</td>
                <td><div className="row-actions"><button className="small-action" onClick={() => openModal("member", member)}>Edit</button><button className="small-action delete" onClick={() => removeRecord("members", member)}>Delete</button></div></td>
              </tr>
            );
          }) : <EmptyRow columns={4}>No members just yet. Add your first reader to get started.</EmptyRow>}
        </Table>
      </>
    );
  }

  function renderLoans() {
    return (
      <>
        <PageHeading eyebrow="THE READING CIRCLE" title="Borrow & return" subtitle="Keep track of every book finding its way home." action={<button className="button button-primary" onClick={openBorrowModal}>＋ Borrow a book</button>} />
        {!API_URL && <SettingsNotice />}
        <div className="toolbar"><span className="count-label">{activeLoans.length} currently out · {activeLoans.filter(isOverdue).length} overdue</span></div>
        <Table headers={["BOOK", "MEMBER", "BORROWED", "DUE DATE", "STATUS", "ACTIONS"]}>{loanRows(sortedLoans, true)}</Table>
      </>
    );
  }

  const addLabels = { dashboard: "Add a book", books: "Add a book", members: "Add a member", loans: "Borrow a book" };
  const pageContent = loading
    ? <div className="loading-state">Taking a look at the shelves…</div>
    : error
      ? <div className="error-state"><h2>We couldn’t load your library</h2><p>{error}</p><button className="button button-primary" onClick={refresh}>Try again</button></div>
      : ({ dashboard: renderDashboard, books: renderBooks, members: renderMembers, loans: renderLoans })[view]();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Reading Room home"><span className="brand-mark" aria-hidden="true">r</span><span>reading room<span className="brand-sub">LIBRARY</span></span></a>
        <p className="nav-label">WORKSPACE</p>
        <nav className="primary-nav" aria-label="Main navigation">
          {Object.entries(views).map(([key, label]) => (
            <button className={`nav-link ${view === key ? "active" : ""}`} data-view={key} onClick={() => navigate(key)} key={key}>
              <span className="nav-icon">{key === "dashboard" ? "⌂" : key === "books" ? "▤" : key === "members" ? "♙" : "↗"}</span>{label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><span className="note-icon">✳</span><strong>A little room to grow</strong><p>Every great story starts with a first page.</p></div>
          <div className="profile-button"><span className="avatar">GL</span><span className="profile-copy"><strong>Library admin</strong><small>MockAPI workspace</small></span></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{views[view]}</strong></div>
          <div className="topbar-actions">
            <span className="today-label">{new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span>
            <button className="button button-primary top-add-button" onClick={topAddAction}><span>＋</span><span>{addLabels[view]}</span></button>
          </div>
        </header>
        <section className="page-content" aria-live="polite">{pageContent}</section>
        {toast && <div className={`toast show ${toast.isError ? "error" : ""}`} role="status" aria-live="polite">{toast.message}</div>}
      </main>
      {modal && <Modal key={`${modal.type}-${modal.record?.id || "new"}`} modal={modal} books={books.filter((book) => availableCopies(book) > 0).map((book) => ({ ...book, available: availableCopies(book) }))} members={members} onClose={() => setModal(null)} onSubmit={saveModal} />}
    </div>
  );
}

function Stat({ label, value, icon }) {
  return <article className="stat-card"><div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong></div><span className="stat-icon">{icon}</span></article>;
}

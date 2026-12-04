import React, { useEffect, useState } from "react";

const url = (import.meta.env.VITE_API_BASE_URL || "").trim();

function today() {
  return new Date().toISOString().slice(0, 10);
}

function App() {
  const [page, setPage] = useState("Dashboard");
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState("");

  const books = items.filter((item) => item.recordType === "book");
  const members = items.filter((item) => item.recordType === "member");
  const loans = items.filter((item) => item.recordType === "loan");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    if (!url) {
      setError("Add VITE_API_BASE_URL to the .env file.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${url.replace(/\/+$/, "")}/todos`);
      if (!response.ok) throw new Error("Could not load library data.");
      setItems(await response.json());
      setError("");
    } catch (problem) {
      setError(problem.message);
    }
    setLoading(false);
  }

  async function saveData(event) {
    event.preventDefault();
    setFormError("");

    let data = {};
    if (form.type === "book") {
      const title = form.title.trim();
      const author = form.author.trim();
      const category = form.category.trim();
      const isbn = form.isbn.replace(/[\s-]/g, "");
      const totalCopies = Number(form.totalCopies);

      if (!title || !author) {
        setFormError("Title and author are required.");
        return;
      }
      if (!Number.isInteger(totalCopies) || totalCopies < 1) {
        setFormError("Total copies must be a whole number of at least 1.");
        return;
      }
      if (isbn && !/^(97[89]\d{10}|\d{9}[\dX])$/i.test(isbn)) {
        setFormError("Enter a valid ISBN-10 or ISBN-13.");
        return;
      }
      if (isbn && books.some((book) =>
        String(book.id) !== String(form.id || "") &&
        book.isbn?.replace(/[\s-]/g, "").toUpperCase() === isbn.toUpperCase()
      )) {
        setFormError("This ISBN already belongs to another book.");
        return;
      }

      data = {
        recordType: "book",
        title,
        author,
        category,
        isbn,
        totalCopies
      };
    } else if (form.type === "member") {
      const name = form.name.trim();
      const email = form.email.trim().toLowerCase();
      const phone = form.phone.trim();

      if (!name) {
        setFormError("Full name is required.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFormError("Enter a valid email address.");
        return;
      }
      if (phone && !/^\d{11}$/.test(phone)) {
        setFormError("Phone number must be exactly 11 digits.");
        return;
      }
      if (members.some((member) =>
        String(member.id) !== String(form.id || "") &&
        member.email?.trim().toLowerCase() === email
      )) {
        setFormError("This email address is already registered.");
        return;
      }

      data = {
        recordType: "member",
        name,
        email,
        phone
      };
    } else {
      const selectedBook = getBook(form.bookId);
      const selectedMember = getMember(form.memberId);

      if (!selectedBook) {
        setFormError("Select a valid book.");
        return;
      }
      if (!selectedMember) {
        setFormError("Select a valid member.");
        return;
      }
      if (availableCopies(selectedBook) < 1) {
        setFormError("This book has no copies available.");
        return;
      }
      if (!form.dueDate || form.dueDate < today()) {
        setFormError("Due date must be today or a future date.");
        return;
      }

      data = {
        recordType: "loan",
        bookId: form.bookId,
        memberId: form.memberId,
        borrowedAt: today(),
        dueDate: form.dueDate,
        returnedAt: ""
      };
    }

    const id = form.id ? `/${form.id}` : "";
    const method = form.id ? "PUT" : "POST";

    try {
      const response = await fetch(`${url.replace(/\/+$/, "")}/todos${id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error("Could not save the record.");
      setForm(null);
      loadData();
    } catch (problem) {
      alert(problem.message);
    }
  }

  async function deleteData(item) {
    if (!window.confirm("Delete this record?")) return;

    try {
      const response = await fetch(`${url.replace(/\/+$/, "")}/todos/${item.id}`, {
        method: "DELETE"
      });
      if (!response.ok) throw new Error("Could not delete the record.");
      loadData();
    } catch (problem) {
      alert(problem.message);
    }
  }

  async function returnBook(loan) {
    try {
      const response = await fetch(`${url.replace(/\/+$/, "")}/todos/${loan.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...loan, returnedAt: today() })
      });
      if (!response.ok) throw new Error("Could not return the book.");
      loadData();
    } catch (problem) {
      alert(problem.message);
    }
  }

  function openBookForm(book) {
    setFormError("");
    setForm(book ? { ...book, type: "book" } : {
      type: "book",
      title: "",
      author: "",
      category: "",
      isbn: "",
      totalCopies: 1
    });
  }

  function openMemberForm(member) {
    setFormError("");
    setForm(member ? { ...member, type: "member" } : {
      type: "member",
      name: "",
      email: "",
      phone: ""
    });
  }

  function openLoanForm() {
    setFormError("");
    setForm({ type: "loan", bookId: "", memberId: "", dueDate: "" });
  }

  function availableCopies(book) {
    const borrowed = loans.filter(
      (loan) => !loan.returnedAt && String(loan.bookId) === String(book.id)
    ).length;
    return Math.max(0, Number(book.totalCopies || 0) - borrowed);
  }

  function getBook(id) {
    return books.find((book) => String(book.id) === String(id));
  }

  function getMember(id) {
    return members.find((member) => String(member.id) === String(id));
  }

  function loanStatus(loan) {
    if (loan.returnedAt) return "Returned";
    if (loan.dueDate < today()) return "Overdue";
    return "Borrowed";
  }

  const activeLoans = loans.filter((loan) => !loan.returnedAt);
  const filteredBooks = books.filter((book) =>
    `${book.title} ${book.author} ${book.category}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark">r</span>
          <span>reading room<span className="brand-sub">LIBRARY</span></span>
        </a>

        <p className="nav-label">WORKSPACE</p>
        <nav className="primary-nav">
          <button className={`nav-link ${page === "Dashboard" ? "active" : ""}`} onClick={() => setPage("Dashboard")}><span className="nav-icon">⌂</span>Dashboard</button>
          <button className={`nav-link ${page === "Books" ? "active" : ""}`} onClick={() => setPage("Books")}><span className="nav-icon">▤</span>Books</button>
          <button className={`nav-link ${page === "Members" ? "active" : ""}`} onClick={() => setPage("Members")}><span className="nav-icon">♙</span>Members</button>
          <button className={`nav-link ${page === "Loans" ? "active" : ""}`} onClick={() => setPage("Loans")}><span className="nav-icon">↗</span>Borrow &amp; return</button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-icon">✳</span>
            <strong>Library tip</strong>
            <p>Keep book and member details up to date.</p>
          </div>
          <div className="profile-button">
            <span className="avatar">GL</span>
            <span className="profile-copy"><strong>Library admin</strong><small>MockAPI workspace</small></span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{page === "Loans" ? "Borrow & return" : page}</strong></div>
          <div className="topbar-actions">
            <span className="today-label">{new Date().toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" })}</span>
          </div>
        </header>

        <section className="page-content">
          {loading && <div className="loading-state">Taking a look at the shelves…</div>}

          {!loading && error && (
            <div className="error-state">
              <h2>Could not load your library</h2>
              <p>{error}</p>
              <button className="button button-primary" onClick={loadData}>Try again</button>
            </div>
          )}

          {!loading && !error && page === "Dashboard" && (
            <>
              <div className="dashboard-banner">
                <div className="banner-copy">
                  <p className="eyebrow">WELCOME</p>
                  <h1>Library dashboard</h1>
                  <p>Manage books, members, and borrowing in one place.</p>
                  <button className="button banner-button" onClick={() => setPage("Books")}>View books</button>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card"><div><span className="stat-label">Total books</span><strong className="stat-value">{books.length}</strong></div><span className="stat-icon">▤</span></div>
                <div className="stat-card"><div><span className="stat-label">Total members</span><strong className="stat-value">{members.length}</strong></div><span className="stat-icon">♙</span></div>
                <div className="stat-card"><div><span className="stat-label">Borrowed books</span><strong className="stat-value">{activeLoans.length}</strong></div><span className="stat-icon">↗</span></div>
                <div className="stat-card"><div><span className="stat-label">Overdue books</span><strong className="stat-value">{activeLoans.filter((loan) => loan.dueDate < today()).length}</strong></div><span className="stat-icon">⌛</span></div>
              </div>

              <div className="section-heading section-card" style={{ borderRadius: "9px 9px 0 0" }}>
                <div><h2>Recent activity</h2><p>A quick look at the latest checkouts</p></div>
                <button className="text-button" onClick={() => setPage("Loans")}>All borrowing activity →</button>
              </div>
              <Table headers={["BOOK", "MEMBER", "BORROWED", "DUE DATE", "STATUS"]}>
                {loans.length ? [...loans].reverse().slice(0, 5).map((loan) => (
                  <tr key={loan.id}>
                    <td>{getBook(loan.bookId)?.title || "Unknown"}</td>
                    <td>{getMember(loan.memberId)?.name || "Unknown"}</td>
                    <td>{loan.borrowedAt}</td>
                    <td>{loan.dueDate}</td>
                    <td><span className={`status ${loanStatus(loan).toLowerCase()}`}>{loanStatus(loan)}</span></td>
                  </tr>
                )) : <EmptyRow columns={5}>No borrowing activity yet.</EmptyRow>}
              </Table>
            </>
          )}

          {!loading && !error && page === "Books" && (
            <>
              <PageHeading eyebrow="BOOKS" title="Books" subtitle="Manage the library collection." action={<button className="button button-primary" onClick={() => openBookForm()}>＋ Add a book</button>} />
              <div className="toolbar">
                <label className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, author, or category…" /></label>
                <span className="count-label">{filteredBooks.length} {filteredBooks.length === 1 ? "book" : "books"}</span>
              </div>
              <Table headers={["BOOK", "CATEGORY", "ISBN", "AVAILABLE", "ACTIONS"]}>
                {filteredBooks.length ? filteredBooks.map((book) => (
                  <tr key={book.id}>
                    <td><strong>{book.title}</strong><br /><small>{book.author}</small></td>
                    <td><span className="tag">{book.category || "Uncategorized"}</span></td>
                    <td>{book.isbn || "—"}</td>
                    <td>{availableCopies(book)} / {book.totalCopies}</td>
                    <td>
                      <div className="row-actions">
                        <button className="small-action" onClick={() => openBookForm(book)}>Edit</button>
                        <button className="small-action delete" onClick={() => deleteData(book)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                )) : <EmptyRow columns={5}>No books found.</EmptyRow>}
              </Table>
            </>
          )}

          {!loading && !error && page === "Members" && (
            <>
              <PageHeading eyebrow="MEMBERS" title="Members" subtitle="Manage library members." action={<button className="button button-primary" onClick={() => openMemberForm()}>＋ Add a member</button>} />
              <div className="toolbar"><span className="count-label">{members.length} {members.length === 1 ? "member" : "members"}</span></div>
              <Table headers={["MEMBER", "PHONE", "BOOKS OUT", "ACTIONS"]}>
                {members.length ? members.map((member) => (
                  <tr key={member.id}>
                    <td><strong>{member.name}</strong><br /><small>{member.email}</small></td>
                    <td>{member.phone || "—"}</td>
                    <td>{activeLoans.filter((loan) => String(loan.memberId) === String(member.id)).length}</td>
                    <td>
                      <div className="row-actions">
                        <button className="small-action" onClick={() => openMemberForm(member)}>Edit</button>
                        <button className="small-action delete" onClick={() => deleteData(member)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                )) : <EmptyRow columns={4}>No members yet.</EmptyRow>}
              </Table>
            </>
          )}

          {!loading && !error && page === "Loans" && (
            <>
              <PageHeading eyebrow="BORROWING" title="Borrow & return" subtitle="Track borrowed and returned books." action={<button className="button button-primary" onClick={openLoanForm}>＋ Borrow a book</button>} />
              <Table headers={["BOOK", "MEMBER", "BORROWED", "DUE DATE", "STATUS", "ACTIONS"]}>
                {loans.length ? loans.map((loan) => (
                  <tr key={loan.id}>
                    <td>{getBook(loan.bookId)?.title || "Unknown"}</td>
                    <td>{getMember(loan.memberId)?.name || "Unknown"}</td>
                    <td>{loan.borrowedAt}</td>
                    <td>{loan.dueDate}</td>
                    <td><span className={`status ${loanStatus(loan).toLowerCase()}`}>{loanStatus(loan)}</span></td>
                    <td>{!loan.returnedAt && <button className="small-action" onClick={() => returnBook(loan)}>Return</button>}</td>
                  </tr>
                )) : <EmptyRow columns={6}>No loans yet.</EmptyRow>}
              </Table>
            </>
          )}
        </section>
      </main>

      {form && (
        <div className="dialog-overlay" onMouseDown={(event) => event.target === event.currentTarget && setForm(null)}>
          <section className="dialog-card">
            <form onSubmit={saveData}>
              <div className="dialog-heading">
                <div><p className="eyebrow">NEW RECORD</p><h2>{form.type === "book" ? "Book details" : form.type === "member" ? "Member details" : "Borrow a book"}</h2></div>
                <button type="button" className="dialog-close" onClick={() => setForm(null)}>×</button>
              </div>

              <div className="dialog-fields">
                {formError && <div className="form-error" role="alert">{formError}</div>}
                {form.type === "book" && <>
                  <div className="field"><label>Title</label><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required maxLength="120" /></div>
                  <div className="field"><label>Author</label><input value={form.author} onChange={(event) => setForm({ ...form, author: event.target.value })} required maxLength="120" /></div>
                  <div className="field"><label>Category</label><input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></div>
                  <div className="field"><label>ISBN</label><input value={form.isbn} onChange={(event) => setForm({ ...form, isbn: event.target.value })} placeholder="ISBN-10 or ISBN-13" /></div>
                  <div className="field"><label>Total copies</label><input type="number" min="1" value={form.totalCopies} onChange={(event) => setForm({ ...form, totalCopies: event.target.value })} required /></div>
                </>}

                {form.type === "member" && <>
                  <div className="field"><label>Full name</label><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength="120" /></div>
                  <div className="field"><label>Email address</label><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></div>
                  <div className="field"><label>Phone number</label><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} inputMode="numeric" pattern="[0-9]{11}" maxLength="11" placeholder="11-digit phone number" /></div>
                </>}

                {form.type === "loan" && <>
                  <div className="field"><label>Book</label><select value={form.bookId} onChange={(event) => setForm({ ...form, bookId: event.target.value })} required><option value="">Select a book</option>{books.map((book) => <option key={book.id} value={book.id}>{book.title}</option>)}</select></div>
                  <div className="field"><label>Member</label><select value={form.memberId} onChange={(event) => setForm({ ...form, memberId: event.target.value })} required><option value="">Select a member</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></div>
                  <div className="field"><label>Due date</label><input type="date" min={today()} value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} required /></div>
                </>}
              </div>

              <div className="dialog-actions">
                <button type="button" className="button button-quiet" onClick={() => setForm(null)}>Cancel</button>
                <button type="submit" className="button button-primary">Save</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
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

function EmptyRow({ columns, children }) {
  return <tr><td className="table-empty" colSpan={columns}>{children}</td></tr>;
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-heading">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div>
      {action}
    </div>
  );
}

export default App;

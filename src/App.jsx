import React, { useEffect, useState } from "react";

const API_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

function today() {
  return new Date().toISOString().slice(0, 10);
}

async function api(method, id, data) {
  const response = await fetch(
    `${API_URL}/todos${id ? `/${id}` : ""}`,
    {
      method,
      headers: { "Content-Type": "application/json" },
      body: data ? JSON.stringify(data) : undefined
    }
  );

  if (!response.ok) throw new Error("API request failed");
  return method === "DELETE" ? null : response.json();
}

export default function App() {
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState("Dashboard");
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState("book");
  const [form, setForm] = useState({});
  const [error, setError] = useState("");

  const books = records.filter((item) => item.recordType === "book");
  const members = records.filter((item) => item.recordType === "member");
  const loans = records.filter((item) => item.recordType === "loan");

  async function loadRecords() {
    if (!API_URL) {
      setError("Please add VITE_API_BASE_URL to your .env file.");
      return;
    }

    try {
      setRecords(await api("GET"));
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    }
  }

  useEffect(() => {
    loadRecords();
  }, []);

  function openForm(type) {
    setFormType(type);
    setForm(type === "book"
      ? { title: "", author: "", category: "", totalCopies: 1 }
      : type === "member"
        ? { name: "", email: "" }
        : { bookId: "", memberId: "", dueDate: "" });
    setShowForm(true);
  }

  function changeForm(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function save(event) {
    event.preventDefault();

    try {
      if (formType === "loan") {
        await api("POST", null, {
          recordType: "loan",
          bookId: form.bookId,
          memberId: form.memberId,
          borrowedAt: today(),
          dueDate: form.dueDate,
          returnedAt: ""
        });
      } else {
        await api("POST", null, {
          recordType: formType,
          ...form,
          totalCopies: formType === "book" ? Number(form.totalCopies) : undefined
        });
      }

      setShowForm(false);
      loadRecords();
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this record?")) return;
    await api("DELETE", id);
    loadRecords();
  }

  async function returnBook(loan) {
    await api("PUT", loan.id, { ...loan, returnedAt: today() });
    loadRecords();
  }

  function availableCopies(book) {
    const borrowed = loans.filter(
      (loan) => loan.bookId === book.id && !loan.returnedAt
    ).length;
    return Number(book.totalCopies || 0) - borrowed;
  }

  return (
    <div className="app">
      <aside>
        <h2>Library</h2>
        {["Dashboard", "Books", "Members", "Loans"].map((name) => (
          <button
            key={name}
            className={page === name ? "active" : ""}
            onClick={() => setPage(name)}
          >
            {name}
          </button>
        ))}
      </aside>

      <main>
        <h1>{page}</h1>
        {error && <p className="error">{error}</p>}

        {page === "Dashboard" && (
          <div className="cards">
            <div><strong>{books.length}</strong><span>Books</span></div>
            <div><strong>{members.length}</strong><span>Members</span></div>
            <div><strong>{loans.filter((loan) => !loan.returnedAt).length}</strong><span>Borrowed</span></div>
          </div>
        )}

        {page === "Books" && (
          <>
            <button className="add" onClick={() => openForm("book")}>Add Book</button>
            <table>
              <thead><tr><th>Title</th><th>Author</th><th>Available</th><th>Action</th></tr></thead>
              <tbody>
                {books.map((book) => (
                  <tr key={book.id}>
                    <td>{book.title}</td>
                    <td>{book.author}</td>
                    <td>{availableCopies(book)}</td>
                    <td><button onClick={() => remove(book.id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {page === "Members" && (
          <>
            <button className="add" onClick={() => openForm("member")}>Add Member</button>
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Action</th></tr></thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id}>
                    <td>{member.name}</td>
                    <td>{member.email}</td>
                    <td><button onClick={() => remove(member.id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {page === "Loans" && (
          <>
            <button className="add" onClick={() => openForm("loan")}>Borrow Book</button>
            <table>
              <thead><tr><th>Book</th><th>Member</th><th>Due</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {loans.map((loan) => {
                  const book = books.find((item) => item.id === loan.bookId);
                  const member = members.find((item) => item.id === loan.memberId);
                  return (
                    <tr key={loan.id}>
                      <td>{book?.title || "Unknown"}</td>
                      <td>{member?.name || "Unknown"}</td>
                      <td>{loan.dueDate}</td>
                      <td>{loan.returnedAt ? "Returned" : "Borrowed"}</td>
                      <td>
                        {!loan.returnedAt && (
                          <button onClick={() => returnBook(loan)}>Return</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {showForm && (
          <div className="overlay">
            <form onSubmit={save}>
              <h2>{formType === "loan" ? "Borrow Book" : `Add ${formType}`}</h2>

              {formType === "book" && (
                <>
                  <input name="title" placeholder="Title" value={form.title} onChange={changeForm} required />
                  <input name="author" placeholder="Author" value={form.author} onChange={changeForm} required />
                  <input name="category" placeholder="Category" value={form.category} onChange={changeForm} />
                  <input name="totalCopies" type="number" min="1" value={form.totalCopies} onChange={changeForm} required />
                </>
              )}

              {formType === "member" && (
                <>
                  <input name="name" placeholder="Name" value={form.name} onChange={changeForm} required />
                  <input name="email" type="email" placeholder="Email" value={form.email} onChange={changeForm} required />
                </>
              )}

              {formType === "loan" && (
                <>
                  <select name="bookId" value={form.bookId} onChange={changeForm} required>
                    <option value="">Select book</option>
                    {books.filter((book) => availableCopies(book) > 0).map((book) => (
                      <option key={book.id} value={book.id}>{book.title}</option>
                    ))}
                  </select>
                  <select name="memberId" value={form.memberId} onChange={changeForm} required>
                    <option value="">Select member</option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                  </select>
                  <input name="dueDate" type="date" value={form.dueDate} onChange={changeForm} required />
                </>
              )}

              <div className="form-actions">
                <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="primary">Save</button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

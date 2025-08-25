import React, { useState } from "react";
import "./App.css";


const withNotes = (WrappedComponent) => {
  return function NotesHOC() {
    const [notes, setNotes] = useState([]);
    const [text, setText] = useState("");

    const addNote = () => {
      if (text.trim()) {
        setNotes([...notes, text]);
        setText("");
      }
    };

    const deleteNote = (index) => {
      setNotes(notes.filter((_, i) => i !== index));
    };

    return (
      <div className="app-container">
        <h2>📝 My Notes</h2>
        <div className="input-section">
          <input
            className="note-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write something..."
          />
          <button className="add-btn" onClick={addNote}>
            Add
          </button>
        </div>
        <WrappedComponent notes={notes} onDelete={deleteNote} />
      </div>
    );
  };
};


const NotesList = ({ notes, onDelete }) => (
  <ul className="notes-list">
    {notes.map((note, i) => (
      <li key={i} className="note-item">
        {note}
        <button className="delete-btn" onClick={() => onDelete(i)}>
          ❌
        </button>
      </li>
    ))}
  </ul>
);

export default withNotes(NotesList);

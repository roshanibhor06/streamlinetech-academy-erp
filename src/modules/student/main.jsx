import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import "./styles/global.css";
import "./styles/layout.css";
import "./styles/components.css";
import "./styles/dashboard.css";
import "./styles/profile.css";
import "./styles/courses.css";
import "./styles/attendance.css";
import "./styles/assignments.css";
import "./styles/projects.css";
import "./styles/performance.css";
import "./styles/internship.css";
import "./styles/arena.css";
import "./styles/communication.css";

import { StudentProvider } from "./context/StudentContext.jsx";
import App from "./App.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <StudentProvider>
        <App />
      </StudentProvider>
    </BrowserRouter>
  </React.StrictMode>,
);

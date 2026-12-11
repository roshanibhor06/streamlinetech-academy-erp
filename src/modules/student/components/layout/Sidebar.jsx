import { NavLink } from "react-router-dom";
import { NAV_ITEMS } from "../../config/navigation";

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? "show" : ""}`}
        onClick={onClose}
      />

      <aside className={`sidebar ${isOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <i className="bi bi-layers-fill" />
          </div>
          <div>
            <div className="brand-name">Streamline Tech</div>
            <div className="brand-sub">Student Portal</div>
          </div>
        </div>

        <ul className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <li key={item.id}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
                onClick={onClose}
              >
                <i className={`bi ${item.icon}`} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">
          Streamline Tech Training Academy ERP
          <br />
          Demonstration build
        </div>
      </aside>
    </>
  );
}

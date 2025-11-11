import React, { useState, useRef, useEffect } from "react";
import styles from "./HeaderMenu.module.css";
import { Link } from "react-router-dom";
import logo from "./assets/stride_logo.png";
import {
  FaUserCircle,
  FaCog,
  FaUsers, // Keep FaUsers for the new invite button
  FaShieldAlt,
  FaSignOutAlt,
  FaBars,
  FaTimes,
} from "react-icons/fa";

const HeaderMenu: React.FC<{
  onLogout?: () => void;
  currentUser?: {
    id: string;
    email: string;
    name: string;
    role?: string;
    avatarUrl?: string;
  } | null;
  isAdmin?: boolean;
}> = ({ onLogout, currentUser, isAdmin }) => {
  const [open, setOpen] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(event.target as Node)
      ) {
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function logout() {
    if (onLogout) {
      onLogout();
    } else {
      localStorage.removeItem("authToken");
      window.location.reload();
    }
  }

  return (
    <div className={styles.header}>
      <div className={styles.leftSection}>
        <div className={styles.logo}>
          <img src={logo} alt="Stride Logo" className={styles.logoIcon} />
          <span className={styles.logoText}>Stride</span>
        </div>
      </div>

      <div className={styles.rightSection}>
        <nav className={styles.centerSection}>
          <Link to="/home" className={styles.navLink}>
            Home
          </Link>
          <Link to="/workspace" className={styles.navLink}>
            Workspace
          </Link>
        </nav>
        <button
          className={styles.hamburgerButton}
          onClick={() => setMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Toggle menu"
        >
          {isMobileMenuOpen ? <FaTimes /> : <FaBars />}
        </button>

        <div className={styles.profileWrapper} ref={dropdownRef}>
          <button
            className={`${styles.profileButton} ${open ? styles.active : ""}`}
            onClick={() => setOpen(!open)}
          >
            <div className={styles.profileAvatar}>
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt="Profile"
                  className={styles.avatarImage}
                />
              ) : (
                <FaUserCircle className={styles.avatarIcon} />
              )}
            </div>
            <div className={styles.dropdownArrow}>
              <span className={`${styles.arrow} ${open ? styles.arrowUp : ""}`}>
                ▼
              </span>
            </div>
          </button>

          {/* Settings Dropdown */}
          {open && (
            <div className={`${styles.dropdown} ${styles.dropdownAnimate}`}>
              <div className={styles.dropdownHeader}>
                <div className={styles.dropdownUserInfo}>
                  <span className={styles.dropdownUsername}>
                    {currentUser?.name ||
                      currentUser?.email?.split("@")[0] ||
                      "User"}
                  </span>
                </div>
              </div>
              <Link to="/profile" onClick={() => setOpen(false)}>
                <FaCog /> Profile Settings
              </Link>
              <Link to="/teams" onClick={() => setOpen(false)}>
                <FaUsers /> Team Management
              </Link>
              {(isAdmin || currentUser?.role === "admin") && (
                <Link to="/admin" onClick={() => setOpen(false)}>
                  <FaShieldAlt /> Admin Workspace
                </Link>
              )}
              <div className={styles.dropdownDivider} />
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  logout();
                  setOpen(false);
                }}
                className={styles.signOutLink}
              >
                <FaSignOutAlt /> Sign Out
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Menu */}
      <div
        ref={mobileMenuRef}
        className={`${styles.mobileMenu} ${
          isMobileMenuOpen ? styles.mobileMenuOpen : ""
        }`}
      >
        <Link
          to="/home"
          className={styles.mobileNavLink}
          onClick={() => setMobileMenuOpen(false)}
        >
          Home
        </Link>
        <Link
          to="/workspace"
          className={styles.mobileNavLink}
          onClick={() => setMobileMenuOpen(false)}
        >
          Workspace
        </Link>
      </div>
    </div>
  );
};

export default HeaderMenu;

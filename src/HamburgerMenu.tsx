import React, { useState } from 'react';
import { FaBars, FaTimes } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import styles from './HamburgerMenu.module.css';

const HamburgerMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className={styles.hamburgerMenuContainer}>
      <button className={styles.hamburgerButton} onClick={toggleMenu}>
        {isOpen ? <FaTimes /> : <FaBars />}
      </button>
      <div className={`${styles.menu} ${isOpen ? styles.open : ''}`}>
        <nav>
          <ul>
            <li>
              <Link to="/overview" onClick={toggleMenu}>
                Overview
              </Link>
            </li>
            <li>
              <Link to="/template-maker" onClick={toggleMenu}>
                Project Template Maker
              </Link>
            </li>
            <li>
              <Link to="/board-manager" onClick={toggleMenu}>
                Project Board Manager
              </Link>
            </li>
            <li>
              <Link to="/archives" onClick={toggleMenu}>
                Archives
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
};

export default HamburgerMenu;

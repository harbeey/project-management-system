import { Outlet } from "react-router-dom";
import HeaderMenu from "./HeaderMenu";
import Footer from "./Footer";
import styles from "./MainLayout.module.css";
import type { User } from "./types";

interface MainLayoutProps {
  onLogout: () => void;
  currentUser: User | null;
  isAdmin: boolean;
  onWorkspaceClick: () => void;
  onPrivacyClick: () => void;
  onTermsClick: () => void;
  onCookiesClick: () => void;
}

const MainLayout: React.FC<MainLayoutProps> = ({
  onLogout,
  currentUser,
  isAdmin,
  onWorkspaceClick,
  onPrivacyClick,
  onTermsClick,
  onCookiesClick,
}) => {
  return (
    <div className={styles.container}>
      <HeaderMenu
        onLogout={onLogout}
        currentUser={currentUser}
        isAdmin={isAdmin}
      />
      <main className={styles.mainContent}>
        <Outlet />
      </main>
      <Footer
        onWorkspaceClick={onWorkspaceClick}
        onPrivacyClick={onPrivacyClick}
        onTermsClick={onTermsClick}
        onCookiesClick={onCookiesClick}
      />
    </div>
  );
};

export default MainLayout;

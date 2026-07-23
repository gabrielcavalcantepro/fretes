import { useEffect, useState } from "react";
import { api, onUnauthorized } from "./api/client";
import { Logo } from "./components/Logo";
import { LoginPage } from "./pages/LoginPage";
import { ProductsPage } from "./pages/ProductsPage";
import { FreightPage } from "./pages/FreightPage";
import "./App.css";

type Tab = "frete" | "produtos";
type AuthStatus = "checking" | "authenticated" | "unauthenticated";

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const [activeTab, setActiveTab] = useState<Tab>("frete");

  useEffect(() => {
    onUnauthorized(() => setAuthStatus("unauthenticated"));
    api
      .me()
      .then(() => setAuthStatus("authenticated"))
      .catch(() => setAuthStatus("unauthenticated"));
  }, []);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setAuthStatus("unauthenticated");
    }
  }

  if (authStatus === "checking") {
    return (
      <div className="app-loading">
        <Logo />
      </div>
    );
  }

  if (authStatus === "unauthenticated") {
    return <LoginPage onAuthenticated={() => setAuthStatus("authenticated")} />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__left">
          <Logo />
          <nav className="app-tabs" aria-label="Navegação principal">
            <button
              type="button"
              className={`app-tab ${activeTab === "frete" ? "app-tab--active" : ""}`}
              onClick={() => setActiveTab("frete")}
            >
              Comparador de Frete
            </button>
            <button
              type="button"
              className={`app-tab ${activeTab === "produtos" ? "app-tab--active" : ""}`}
              onClick={() => setActiveTab("produtos")}
            >
              Produtos
            </button>
          </nav>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleLogout}>
          Sair
        </button>
      </header>

      <main className="app-main">
        {/* Os dois mantidos montados (só a visibilidade alterna) para que a
            seleção de produto e a tabela carregada na aba de Frete não se
            percam ao navegar para Produtos e voltar. */}
        <div hidden={activeTab !== "frete"}>
          <FreightPage />
        </div>
        <div hidden={activeTab !== "produtos"}>
          <ProductsPage />
        </div>
      </main>
    </div>
  );
}

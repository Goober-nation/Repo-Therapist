import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installStaticApi } from "./staticApi";
import { loadPublicConfig } from "./publicConfig";

if (import.meta.env.MODE === "static") { document.body.classList.add("static-demo"); installStaticApi(); }

// Runtime settings (GET /api/config): requested before the first render so they arrive early.
void loadPublicConfig();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Не найден элемент #root для запуска приложения.");
}

createRoot(rootElement).render(
  <StrictMode>
    <>
      {import.meta.env.MODE === "static" && <div className="snapshot-banner">Демо: баллы преобразованы по формуле 10 * √исходного балла и не являются результатом пересчета метрик. Новая оценка и вход недоступны.</div>}
      <App />
    </>
  </StrictMode>,
);

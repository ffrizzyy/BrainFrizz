import { useTranslation } from "./useTranslation";
import "./about.css";

export function AboutScreen() {
  const { t } = useTranslation();

  return (
    <div className="about">
      <h1 className="screen-title" tabIndex={-1}>
        {t("shell.about.title")}
      </h1>
      <p className="about__lead">{t("shell.about.description")}</p>
      <p className="about__privacy">{t("shell.about.privacy")}</p>
      <p className="about__version">
        {t("shell.about.version", { version: __APP_VERSION__ })}
      </p>

      <section className="about__credits" aria-labelledby="about-credits-title">
        <h2 id="about-credits-title" className="about__credits-title">
          {t("shell.about.credits")}
        </h2>
        <ul className="about__credits-list">
          <li>{t("shell.about.creditsLogo")}</li>
          <li>{t("shell.about.creditsFont")}</li>
        </ul>
      </section>
    </div>
  );
}

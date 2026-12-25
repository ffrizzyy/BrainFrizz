import { useTranslation } from "../../shell/public";
import "./demo.css";

export default function DemoGame() {
  const { t } = useTranslation();

  return (
    <div className="demo-game">
      <p className="demo-game__text">{t("game.demo.placeholder")}</p>
    </div>
  );
}

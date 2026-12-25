import { useTranslation } from "./useTranslation";
import {
  CATEGORY_FILTERS,
  CATEGORY_LABEL_KEYS,
  type CategoryFilter,
} from "./categories";

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 8.5l3.2 3.2L13 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface CategoryChipsProps {
  selected: CategoryFilter;
  onSelect: (filter: CategoryFilter) => void;
}

export function CategoryChips({ selected, onSelect }: CategoryChipsProps) {
  const { t } = useTranslation();

  return (
    <div className="chips" role="group" aria-label={t("shell.filter.label")}>
      {CATEGORY_FILTERS.map((filter) => {
        const pressed = filter === selected;
        const label =
          filter === "all"
            ? t("shell.category.all")
            : t(CATEGORY_LABEL_KEYS[filter]);
        return (
          <button
            key={filter}
            type="button"
            className="chip"
            aria-pressed={pressed}
            onClick={() => onSelect(filter)}
          >
            {pressed && <CheckIcon />}
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

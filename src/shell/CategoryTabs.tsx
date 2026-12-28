import { useTranslation } from "./useTranslation";
import {
  CATEGORY_FILTERS,
  CATEGORY_LABEL_KEYS,
  type CategoryFilter,
} from "./categories";

interface CategoryTabsProps {
  selected: CategoryFilter;
  onSelect: (filter: CategoryFilter) => void;
}

export function CategoryTabs({ selected, onSelect }: CategoryTabsProps) {
  const { t } = useTranslation();

  return (
    <div className="tabs" role="group" aria-label={t("shell.filter.label")}>
      {CATEGORY_FILTERS.map((filter) => {
        const label =
          filter === "all"
            ? t("shell.category.all")
            : t(CATEGORY_LABEL_KEYS[filter]);
        return (
          <button
            key={filter}
            type="button"
            className="tab"
            aria-pressed={filter === selected}
            onClick={() => onSelect(filter)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

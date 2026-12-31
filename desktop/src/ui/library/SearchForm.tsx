/* The search in the open tab of the library, and its jurisdiction choices. */
import type { FormEvent } from "react";
import type {
  JurisdictionFilter,
  LibraryScreenActions,
  LibraryScreenState,
} from "../../viewModels/libraryScreen";
import { Choice } from "../Choice";

export function JurisdictionSwitch(props: {
  filters: LibraryScreenState["filters"];
  filter: JurisdictionFilter;
  onPick: (filter: JurisdictionFilter) => void;
}) {
  return <Choice options={props.filters} value={props.filter} onPick={props.onPick} />;
}

export function SearchForm(props: {
  tab: "forms" | "law";
  state: LibraryScreenState;
  actions: LibraryScreenActions;
}) {
  const { tab, state, actions } = props;
  const { query, filter, searching } = state;
  const example = filter === "CA" ? "17041(a)" : filter === "federal" ? "469(g) or 1.469-5T" : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    actions.search();
  }

  return (
    <form onSubmit={submit} className="flex gap-2.5">
      <input
        value={query}
        onChange={(event) => actions.write(event.target.value)}
        placeholder={
          tab === "forms"
            ? "Type to find a document by title. Press Enter to search the text."
            : example
              ? `Type a section, such as ${example}, or words to search for.`
              : "Type a section or words to search for."
        }
        className="desktop-input min-w-0 flex-1"
      />
      <button
        type="submit"
        disabled={searching || !query.trim()}
        className="desktop-btn desktop-btn-primary"
      >
        {searching ? "Searching…" : "Search the text"}
      </button>
    </form>
  );
}

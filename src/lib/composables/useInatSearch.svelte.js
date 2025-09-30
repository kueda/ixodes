import inatjs from "inaturalistjs";

export function useInatSearch(source, mapResultFn) {
  let comboboxData = $state([]);
  let selectedValue = $state([]);
  let selectedItem = $state(null);
  let loading = $state(false);
  let debounceTimer;

  async function search(query) {
    if (!query || !query.trim()) {
      comboboxData = [];
      return;
    }

    try {
      loading = true;
      console.log('[useInatSearch.svelte.js] query: ', query);
      console.log('[useInatSearch.svelte.js] source: ', source);
      const response = await inatjs.search({
        q: query,
        sources: source,
        per_page: 10
      });
      console.log('[useInatSearch.svelte.js] response', response);

      comboboxData = response.results.map(mapResultFn);
    } catch (e) {
      console.error("Search error:", e);
      comboboxData = [];
    } finally {
      loading = false;
    }
  }

  function handleInputValueChange(e) {
    const query = e.inputValue;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      search(query);
    }, 300);
  }

  function handleValueChange(e, onChangeFn) {
    selectedValue = e.value;
    if (e.value.length > 0) {
      const selected = comboboxData.find(item => item.value === e.value[0]);
      if (selected) {
        selectedItem = selected.item;
        if (onChangeFn) {
          onChangeFn(selected.item);
        }
      }
    } else {
      selectedItem = null;
      if (onChangeFn) {
        onChangeFn(null);
      }
    }
  }

  function clearSelection() {
    selectedValue = [];
    selectedItem = null;
    comboboxData = [];
  }

  return {
    get comboboxData() { return comboboxData; },
    get selectedValue() { return selectedValue; },
    get selectedItem() { return selectedItem; },
    set selectedItem(value) { selectedItem = value; },
    get loading() { return loading; },
    handleInputValueChange,
    handleValueChange,
    clearSelection
  };
}

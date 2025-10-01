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
      const response = await inatjs.search({
        q: query,
        sources: source,
        per_page: 10
      });

      comboboxData = response.results.map(mapResultFn);
    } catch (e) {
      console.error("Search error:", e);
      comboboxData = [];
    } finally {
      loading = false;
    }
  }

  // Loads an item by ID and populates the combobox with it. This is needed
  // when initializing from URL hash state - we have the ID but need to fetch
  // the full item details to display the name, photo, etc.
  async function loadById(id) {
    try {
      loading = true;
      let response;
      if (source === 'taxa') {
        response = await inatjs.taxa.fetch(id);
      } else if (source === 'places') {
        response = await inatjs.places.fetch(id);
      } else if (source === 'projects') {
        response = await inatjs.projects.fetch(id);
      } else if (source === 'users') {
        response = await inatjs.users.fetch(id);
      }

      if (response?.results?.[0]) {
        const item = response.results[0];
        selectedItem = item;
        const mapped = mapResultFn({ taxon: item, record: item });
        comboboxData = [mapped];
        selectedValue = [mapped.value];
      }
    } catch (e) {
      console.error("Error loading item by ID:", e);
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
    clearSelection,
    loadById
  };
}

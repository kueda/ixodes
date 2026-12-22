<script lang="ts">
  import Calendar from '@lucide/svelte/icons/calendar';
  import Clock from '@lucide/svelte/icons/clock';

  let {
    datetime,
    mode = 'observed'
  }: {
    datetime: string | undefined;
    mode?: 'observed' | 'created';
  } = $props();

  const parsedDate = $derived(() => {
    if (!datetime) return null;

    // Parse the datetime string to extract date components
    // Format is typically: "2025-08-27T14:30:00Z" or "2025-08-27"
    const match = datetime.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;

    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const day = parseInt(match[3], 10);

    // Create date object for formatting display (using local timezone for display)
    const date = new Date(datetime);
    if (isNaN(date.getTime())) return null;

    // Format the date string as YYYY-MM-DD using the parsed components
    const dateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return {
      year,
      month,
      day,
      time: date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }),
      formattedDate: date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
      dateString
    };
  });

  function buildHashUrl(filterParams: Record<string, unknown>): string {
    // Get current hash params
    const currentHash = window.location.hash.slice(1);
    const currentParams: Record<string, string> = {};

    if (currentHash) {
      currentHash.split('&').forEach(part => {
        const [key, value] = part.split('=');
        if (key && value !== undefined) {
          currentParams[decodeURIComponent(key)] = decodeURIComponent(value);
        }
      });
    }

    // Merge with new filter params, removing undefined values
    const mergedParams = { ...currentParams, ...filterParams };

    // Remove params that are explicitly deleted (undefined values)
    Object.keys(mergedParams).forEach(key => {
      if (mergedParams[key] === undefined || mergedParams[key] === null) {
        delete mergedParams[key];
      }
    });

    // Build hash string
    const hashString = Object.keys(mergedParams)
      .filter(key => mergedParams[key] !== '')
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(String(mergedParams[key]))}`)
      .join('&');

    return `#${hashString}`;
  }

  const dateFilterUrl = $derived(() => {
    const date = parsedDate();
    if (!date) return '#';

    if (mode === 'created') {
      return buildHashUrl({
        created_on: date.dateString,
        created_d1: undefined,
        created_d2: undefined,
        created_month: undefined,
        created_year: undefined
      });
    } else {
      return buildHashUrl({
        observed_on: date.dateString,
        d1: undefined,
        d2: undefined,
        month: undefined,
        year: undefined
      });
    }
  });

  const monthYearFilterUrl = $derived(() => {
    const date = parsedDate();
    if (!date) return '#';

    if (mode === 'created') {
      return buildHashUrl({
        created_month: date.month,
        created_year: date.year,
        created_on: undefined,
        created_d1: undefined,
        created_d2: undefined
      });
    } else {
      return buildHashUrl({
        month: date.month,
        year: date.year,
        observed_on: undefined,
        d1: undefined,
        d2: undefined
      });
    }
  });

  const yearFilterUrl = $derived(() => {
    const date = parsedDate();
    if (!date) return '#';

    if (mode === 'created') {
      return buildHashUrl({
        created_year: date.year,
        created_on: undefined,
        created_d1: undefined,
        created_d2: undefined,
        created_month: undefined
      });
    } else {
      return buildHashUrl({
        year: date.year,
        observed_on: undefined,
        d1: undefined,
        d2: undefined,
        month: undefined
      });
    }
  });
</script>

{#if parsedDate()}
  {@const date = parsedDate()!}
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-1.5 whitespace-nowrap">
      <Calendar class="shrink-0" size={14} />
      <span>
        <a
          href={monthYearFilterUrl()}
          class="hover:underline"
          title="Filter by {date.formattedDate.split(' ')[0]} {date.year}"
        >
          {date.formattedDate.split(' ')[0]}
        </a>
        <a
          href={dateFilterUrl()}
          class="hover:underline"
          title="Filter by {date.formattedDate}"
        >
          {date.day},
        </a>
        <a
          href={yearFilterUrl()}
          class="hover:underline"
          title="Filter by {date.year}"
        >
          {date.year}
        </a>
      </span>
    </div>
    <div class="flex items-center gap-1.5 whitespace-nowrap">
      <Clock class="shrink-0" size={14} />
      <span>{date.time}</span>
    </div>
  </div>
{:else if datetime}
  <span class="whitespace-nowrap">{datetime}</span>
{/if}

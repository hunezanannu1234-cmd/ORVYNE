const PAGE_SIZE = 500;

export async function fetchAllAdminOrders(supabase, selection) {
  const allOrders = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("orders")
      .select(selection)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    allOrders.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) return { data: allOrders, error: null };
    offset += PAGE_SIZE;
  }
}

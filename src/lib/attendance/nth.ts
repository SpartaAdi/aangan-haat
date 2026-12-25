/** Message key (namespace "slot") for "Extra class" / "2nd class" / "3rd class". n = its place that day (SQL slot_nth). */
export const nthKey = (n: number): "n1" | "n2" | "n3" => (n <= 1 ? "n1" : n === 2 ? "n2" : "n3");

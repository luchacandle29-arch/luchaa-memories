
const SUPABASE_URL = "https://jkwblcwdwmuldgzztmgw.supabase.co";
const SUPABASE_KEY = "sb_publishable_KtxFRW3j9ZLiaDjWFS2TSw_GuUIM1kq";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Supabase client initialized");



async function testConnection() {

    const { data, error } = await supabaseClient
        .from("events")
        .select("id, couple_name, slug, wedding_date")
        .eq("slug", "milica-nikola")
        .single();

    if (error) {
        console.error("Greška pri povezivanju:", error);
        return;
    }

    console.log("Baza uspješno povezana!");
    console.log("Vjenčanje:", data);
}

testConnection();
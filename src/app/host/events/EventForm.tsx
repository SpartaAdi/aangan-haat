import { getTranslations } from "next-intl/server";
import { Problem, input, label } from "@/app/host/food/ui";
import { SubmitButton } from "@/components/aangan/SubmitButton";
import { saveEvent } from "@/lib/events/actions";
import { ABOUT_MAX, CAMP_DAYS, EVENT_KINDS, NAME_MAX, oneOf, SAVE_PROBLEMS, type HostEvent } from "@/lib/events/rules";
import { loadFeatures } from "@/lib/host/features";
import { photoUrl } from "@/lib/host/rules";
import { loadMyPhotos, type MyPage } from "@/lib/host/load";
import { KID_AGE_BANDS } from "@/lib/onboarding/catalog";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { contentProblem } from "@/lib/host/content";

const chip =
  "pressable inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-line bg-surface px-3 text-body text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";
const radio = "size-5 shrink-0 accent-brand";
const hint = "text-small text-ink-2";

/**
 * S13d1 · add or change an event. A plain form: the phone's own date and time pickers, no script of ours beyond the
 * button. "Last day" shows for a camp and the ages for children by CSS alone. The database checks every rule again.
 */
export async function EventForm({ page, event, q }: { page: Pick<MyPage, "id" | "location_kind">; event?: HostEvent; q: Record<string, string | undefined> }) {
  const [t, tx, te, tcat, tl, features, photos] = await Promise.all([
    getTranslations("events"),
    getTranslations("content"),
    getTranslations("event"),
    getTranslations("catalog"),
    getTranslations("listing"),
    loadFeatures(),
    createSupabaseServer().then((s) => loadMyPhotos(s, page.id)),
  ]);
  const bad = q.e === "content" ? contentProblem("event", q.name, q.about) : null;
  const problem = oneOf(SAVE_PROBLEMS, q.e);
  const kids = event && event.age_band !== "adults";
  const saved = {
    name: event?.name ?? "",
    about: event?.about ?? "",
    kind: event?.kind ?? "event",
    start_date: event?.start_date ?? "",
    end_date: event?.end_date ?? "",
    start_time: event?.start ?? "",
    end_time: event?.end ?? "",
    place: event?.place ?? (page.location_kind === "clubhouse" ? "clubhouse" : "home"),
    who: event ? (kids ? "kids" : "adults") : "",
    from: kids ? event.age_band : "5-7",
    to: kids ? (event.age_band_to ?? "") : "",
    seats: event?.seats ? String(event.seats) : "",
    price: event?.price ? String(event.price) : "",
    photo: event?.photo ?? "",
    comp: event?.competition ? "1" : "",
  };
  // S13d2: a child is entered → it stays an Event for children and a competition; a result is saved → its start stays.
  // Only shown here; the database refuses the change whatever the form sends.
  const entries = event?.competition ? event.going.flatMap((g) => g.entries ?? []) : [];
  const entered = entries.length > 0;
  const scored = entries.some((x) => x.result);
  // After a problem: exactly what she typed.
  const v = q.e ? (Object.fromEntries(Object.keys(saved).map((k) => [k, q[k] ?? ""])) as typeof saved) : saved;
  const today = indiaToday();
  const live = photos.filter((p) => p.status === "live" && p.moved_at);
  const url = supabaseConfig()?.url;
  return (
    <>
      <Problem text={bad ? tx(bad.kind, { word: bad.word }) : problem ? t(`problem.${problem}`, { n: /^\d{1,3}$/.test(q.taken ?? "") ? Number(q.taken) : 0, days: CAMP_DAYS }) : null} />
      <form action={saveEvent} className="group/form space-y-6" data-testid="event-form">
        <input type="hidden" name="page" value={page.id} />
        {event && <input type="hidden" name="event" value={event.id} />}
        <fieldset className="space-y-2">
          <legend className={label}>{t("kind")}</legend>
          <div className="flex flex-wrap gap-2">
            {EVENT_KINDS.map((k) => (
              <label key={k} className={chip}>
                <input type="radio" name="kind" value={k} defaultChecked={entered ? k === "event" : v.kind === k} disabled={entered && k !== "event"} className={radio} data-testid={`kind-${k}`} />
                {te(`kind.${k}`)}
              </label>
            ))}
          </div>
          {entered && <p className={hint} data-testid="comp-locked">{t("compLocked")}</p>}
        </fieldset>
        <div className="space-y-1.5">
          <label htmlFor="name" className={label}>{t("name")}</label>
          <input id="name" name="name" className={input} defaultValue={v.name} maxLength={NAME_MAX} placeholder={t("nameHint")} required />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="about" className={label}>{t("about")}</label>
          <textarea id="about" name="about" rows={3} className={`${input} py-2`} defaultValue={v.about} maxLength={ABOUT_MAX} placeholder={t("aboutHint")} />
          <p className={hint}>{t("noFood")}</p>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="start_date" className={label}>{t("date")}</label>
              <input id="start_date" name="start_date" type="date" className={input} defaultValue={scored ? saved.start_date : v.start_date} min={event && event.start_date < today ? event.start_date : today} max={addDays(today, 365)} readOnly={scored} required />
            </div>
            <div className="hidden min-w-0 space-y-1.5 group-has-[[value=camp]:checked]/form:block" data-testid="last-day">
              <label htmlFor="end_date" className={label}>{t("lastDay")}</label>
              <input id="end_date" name="end_date" type="date" className={input} defaultValue={v.end_date} min={today} max={addDays(today, 365 + CAMP_DAYS)} />
            </div>
          </div>
          <p className={`${hint} hidden group-has-[[value=camp]:checked]/form:block`}>{t("campHint", { n: CAMP_DAYS })}</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="start_time" className={label}>{t("from")}</label>
              <input id="start_time" name="start_time" type="time" className={input} defaultValue={scored ? saved.start_time : v.start_time} readOnly={scored} required />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="end_time" className={label}>{t("until")}</label>
              <input id="end_time" name="end_time" type="time" className={input} defaultValue={v.end_time} required />
            </div>
          </div>
          {scored && <p className={hint} data-testid="scored-hint">{t("scoredHint")}</p>}
        </div>
        <fieldset className="space-y-2">
          <legend className={label}>{t("who")}</legend>
          <div className="flex flex-wrap gap-2">
            <label className={chip}>
              <input type="radio" name="who" value="adults" defaultChecked={v.who === "adults" && !entered} disabled={entered} className={radio} required data-testid="who-adults" />
              {t("whoAdults")}
            </label>
            <label className={chip}>
              <input type="radio" name="who" value="kids" defaultChecked={v.who === "kids" || entered} className={radio} required data-testid="who-kids" />
              {t("whoKids")}
            </label>
          </div>
          <div className="hidden space-y-2 group-has-[[value=kids]:checked]/form:block" data-testid="kid-ages">
            <div className="grid grid-cols-2 gap-3">
              <label className="block min-w-0 space-y-1.5 text-body text-ink">
                <span className="block">{t("ageFrom")}</span>
                <select name="from" defaultValue={v.from} className={input}>
                  {KID_AGE_BANDS.map((b) => <option key={b} value={b}>{b.replace("-", "–")}</option>)}
                </select>
              </label>
              <label className="block min-w-0 space-y-1.5 text-body text-ink">
                <span className="block">{t("ageTo")}</span>
                <select name="to" defaultValue={v.to} className={input}>
                  <option value="">{t("ageSame")}</option>
                  {KID_AGE_BANDS.slice(1).map((b) => <option key={b} value={b}>{b.replace("-", "–")}</option>)}
                </select>
              </label>
            </div>
            <p className={hint}>{t("kidsRule")}</p>
          </div>
          {features.competitionsAvailable && (
            <div className="hidden space-y-1.5 pt-1 group-has-[[value=event]:checked]/form:group-has-[[value=kids]:checked]/form:block" data-testid="comp">
              <input type="hidden" name="comp_shown" value="1" />
              {entered && <input type="hidden" name="comp" value="1" />}
              <label className={chip}>
                <input type="checkbox" name="comp" value="1" defaultChecked={entered || v.comp === "1"} disabled={entered} aria-describedby="comp-hint" className={radio} data-testid="comp-tick" />
                {t("comp")}
              </label>
              <p id="comp-hint" className={hint}>{t("compHint")}</p>
            </div>
          )}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className={label}>{t("place")}</legend>
          <div className="flex flex-wrap gap-2">
            <label className={chip}>
              <input type="radio" name="place" value="home" defaultChecked={v.place === "home"} className={radio} required />
              {t("placeHome")}
            </label>
            <label className={chip}>
              <input type="radio" name="place" value="clubhouse" defaultChecked={v.place === "clubhouse"} className={radio} required data-testid="place-clubhouse" />
              {tl("clubhouse")}
            </label>
          </div>
          <p className={`${hint} group-has-[[value=clubhouse]:checked]/form:hidden`}>{t("homeNote")}</p>
          <p className={`${hint} hidden group-has-[[value=clubhouse]:checked]/form:block`}>{t("clubhouseNote")}</p>
        </fieldset>
        <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="seats" className={label}>{t("seats")}</label>
            <input id="seats" name="seats" className={input} inputMode="numeric" pattern="[0-9]*" maxLength={3} defaultValue={v.seats} placeholder={t("noLimit")} aria-describedby="seats-hint" />
            <p id="seats-hint" className={hint}>{t("seatsHint")}</p>
          </div>
          <div className="min-w-0 space-y-1.5">
            <label htmlFor="price" className={label}>{t("price")}</label>
            <input id="price" name="price" className={input} inputMode="numeric" maxLength={8} defaultValue={v.price} placeholder={tl("free")} aria-describedby="price-hint" />
            <p id="price-hint" className={hint}>{t("priceHint")}</p>
          </div>
        </div>
        {live.length > 0 && url && (
          <fieldset className="space-y-2">
            <legend className={label}>{tcat("photoTitle")}</legend>
            <div className="flex flex-wrap gap-2">
              <label className={chip}>
                <input type="radio" name="photo" value="" defaultChecked={!live.some((p) => p.id === v.photo)} className={radio} />
                {tcat("photoNo")}
              </label>
              {live.map((p, i) => (
                <label key={p.id} className={`${chip} p-1 pr-3`}>
                  <input type="radio" name="photo" value={p.id} defaultChecked={v.photo === p.id} className={radio} data-testid="photo-pick" />
                  {/* eslint-disable-next-line @next/next/no-img-element -- public bucket file, no image service (S4) */}
                  <img src={photoUrl(url, page.id, p.id, "small")} alt={tcat("photoN", { n: i + 1 })} width={48} height={48} loading="lazy" className="size-12 rounded-chip object-cover" />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <SubmitButton
          label={event ? t("save") : t("publish")}
          busy={te("saving")}
          className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white disabled:opacity-60"
          testId="event-save"
        />
        {!event && <p className={hint}>{t("publishNote")}</p>}
      </form>
    </>
  );
}

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, MapPin, Search } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { api } from "@/services/api/client";
import type { DemoJob, JobFilters } from "@/services/api/types";
import { ErrorNotice, Panel, PageHeading } from "./shared";
import { JobFilterAudit } from "./JobFilterAudit";
import { formatDate } from "@/lib/workspace-date";
import { CompanyLogo } from "./CompanyLogo";
import { WhyButton } from "./kit";

const emptyFilters: JobFilters = {
  role: "",
  location_scope: "city",
  category_scope: "family",
  keyword: "",
  skills: "",
  location: "",
  work_mode: "",
  experience: "",
  category: "",
  employment_type: "",
  company: "",
  industry: "",
  country: "",
  posted_from: "",
  posted_to: "",
  availability: "all",
};
const inputStyle = "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm";
const human = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
function compensation(job: DemoJob) {
  if (!job.salary) return "Not specified";
  const money = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: job.salary.currency,
    maximumFractionDigits: 0,
  });
  return `${money.format(job.salary.minimum)}–${money.format(job.salary.maximum)} / ${job.salary.period}`;
}
function demoStatus(job: DemoJob, referenceDate: string) {
  if (job.posted_date > referenceDate) return "Future-dated demo";
  if (job.closing_date && job.closing_date < referenceDate) return "Expired demo";
  return "Active at dataset date";
}

export function JobsPage() {
  const [form, setForm] = useState<JobFilters>(emptyFilters);
  const [filters, setFilters] = useState<JobFilters>(emptyFilters);
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const options = useQuery({
    queryKey: ["career", "job-options"],
    queryFn: ({ signal }) => api.jobOptions(signal),
    retry: false,
    staleTime: 30_000,
  });
  const jobs = useQuery({
    queryKey: ["career", "jobs", filters, page],
    queryFn: ({ signal }) => api.jobs(filters, page, signal),
    retry: false,
    staleTime: 30_000,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFilters({ ...form });
    setPage(1);
  };
  const reset = () => {
    setForm(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  };
  const textField = (
    key: keyof JobFilters,
    label: string,
    placeholder: string,
    maxLength = 120,
  ) => (
    <label className="text-xs" key={key}>
      {label}
      <input
        className={inputStyle}
        aria-label={label}
        value={form[key]}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );
  const selectField = (key: keyof JobFilters, label: string, values: string[], any: string) => (
    <label className="text-xs" key={key}>
      {label}
      <select
        className={inputStyle}
        aria-label={label}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      >
        <option value="">{any}</option>
        {values.map((value) => (
          <option value={value} key={value}>
            {human(value)}
          </option>
        ))}
      </select>
    </label>
  );
  const [busyJob, setBusyJob] = useState("");
  const [openError, setOpenError] = useState<unknown>();
  const openInWorkspace = async (job: DemoJob) => {
    setBusyJob(job.id);
    setOpenError(undefined);
    try {
      // The job workspace opens saved jobs even before a matching run includes them.
      await api.bookmark(job.id, true);
      await navigate({ to: "/opportunities", search: { job: job.id, step: "fit" } });
    } catch (e) {
      setOpenError(e);
    } finally {
      setBusyJob("");
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="Explore the possibilities"
        title="Opportunity discovery."
        description="Browse a broad demonstration catalogue. Open any job in your workspace to see its fit, tailor documents and apply."
      />
      <p className="k-demo-note">
        <span>Seeded demonstration jobs</span> · All companies, vacancies, salaries and dates are
        synthetic project data, not live openings. Logos are generated placeholders.
      </p>
      <form onSubmit={submit} aria-label="Search demonstration jobs" className="k-filterbar">
        <div className="k-filter-main">
          <label className="k-filter-field is-grow">
            <span>Keyword</span>
            <input
              aria-label="Keyword"
              value={form.keyword}
              maxLength={120}
              placeholder="Role, company or keyword"
              onChange={(e) => setForm({ ...form, keyword: e.target.value })}
            />
          </label>
          <label className="k-filter-field">
            <span>Skills</span>
            <input
              aria-label="Skills"
              aria-describedby="jobs-skills-help"
              value={form.skills}
              maxLength={300}
              placeholder="Python, SQL"
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
            />
          </label>
          <label className="k-filter-field">
            <span>Location</span>
            <input
              aria-label="Location"
              value={form.location}
              maxLength={120}
              placeholder="Bengaluru or Remote"
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </label>
          <button className="k-btn is-primary k-filter-submit" type="submit">
            <Search className="h-3.5 w-3.5" />
            Search jobs
          </button>
        </div>
        <span id="jobs-skills-help" className="sr-only">
          Comma separated. All skills must match; JS and JavaScript are equivalent.
        </span>
        <div className="k-filter-row">
          {selectField(
            "work_mode",
            "Work arrangement",
            ["remote", "hybrid", "onsite"],
            "Any arrangement",
          )}
          {selectField(
            "experience",
            "Experience",
            options.data?.experience_levels || [
              "student",
              "fresher",
              "graduate",
              "entry_level",
              "junior",
              "limited_experience",
            ],
            "Any experience",
          )}
          {selectField("category", "Category", options.data?.categories || [], "All categories")}
          <button className="k-link-btn" type="button" onClick={reset}>
            Reset filters
          </button>
        </div>
        <details className="k-more-filters">
          <summary>More filters</summary>
          <div className="k-filter-grid">
            {selectField(
              "employment_type",
              "Employment type",
              options.data?.employment_types || [
                "internship",
                "full_time",
                "contract",
                "apprenticeship",
              ],
              "Any employment type",
            )}
            {textField("company", "Company", "Synthetic company name", 160)}
            {textField("role", "Role or career area", "AI, ML, Backend Developer")}
            {selectField(
              "location_scope",
              "Location reach",
              ["city", "compatible", "state", "country"],
              "Default city scope",
            )}
            {selectField(
              "category_scope",
              "Category scope",
              ["family", "exact"],
              "Default family scope",
            )}
            {selectField("industry", "Industry", options.data?.industries || [], "All industries")}
            {selectField("country", "Country", options.data?.countries || [], "All countries")}
            <label className="text-xs">
              Posted from
              <input
                className={inputStyle}
                aria-label="Posted from"
                type="date"
                value={form.posted_from}
                onChange={(e) => setForm({ ...form, posted_from: e.target.value })}
              />
            </label>
            <label className="text-xs">
              Posted to
              <input
                className={inputStyle}
                aria-label="Posted to"
                type="date"
                min={form.posted_from || undefined}
                value={form.posted_to}
                onChange={(e) => setForm({ ...form, posted_to: e.target.value })}
              />
            </label>
            <label className="text-xs">
              Dataset availability
              <select
                className={inputStyle}
                aria-label="Dataset availability"
                value={form.availability}
                onChange={(e) =>
                  setForm({ ...form, availability: e.target.value as JobFilters["availability"] })
                }
              >
                <option value="all">All demonstration dates</option>
                <option value="active">Active at reference date</option>
                <option value="expired">Expired examples</option>
                <option value="future">Future-dated examples</option>
              </select>
            </label>
          </div>
        </details>
        {options.isError && (
          <ErrorNotice error={options.error} retry={() => void options.refetch()} />
        )}
      </form>
      {openError ? <ErrorNotice error={openError} /> : null}
      {jobs.isPending ? (
        <Panel>
          <p role="status" aria-label="Loading jobs" className="animate-pulse text-sm">
            Loading demonstration jobs…
          </p>
        </Panel>
      ) : jobs.isError ? (
        <ErrorNotice error={jobs.error} retry={() => void jobs.refetch()} />
      ) : (
        <>
          <div className="k-results-head">
            <p role="status" className="text-sm">
              <b>{jobs.data.total.toLocaleString("en-US").replaceAll(",", "")}</b> demonstration{" "}
              {jobs.data.total === 1 ? "job" : "jobs"}
              <span className="k-subtle">
                {" "}
                · reference date {formatDate(jobs.data.reference_date)}
              </span>
            </p>
            <WhyButton
              label="How results were filtered"
              title="How these results were filtered"
              description={`Dataset ${jobs.data.dataset_version}. Every exclusion is counted and explained.`}
            >
              <JobFilterAudit audit={jobs.data.audit} />
            </WhyButton>
          </div>
          {jobs.data.warnings.map((warning) => (
            <p key={warning} className="mb-4 text-xs text-accent">
              {warning}
            </p>
          ))}
          {jobs.data.items.length === 0 ? (
            <Panel className="py-12 text-center">
              <h2 className="font-display text-2xl">No demonstration jobs found.</h2>
              <p className="mt-3 text-sm text-muted-foreground">
                {jobs.data.audit?.empty_state === "no_jobs_in_dataset"
                  ? "The dataset is empty."
                  : "Jobs exist, but these filters exclude them. Open “How results were filtered”, adjust the location, role or work mode, or browse everything."}
              </p>
              <button className="k-btn mt-5" type="button" onClick={reset}>
                Browse all demo jobs
              </button>
            </Panel>
          ) : (
            <div className="k-job-grid">
              {jobs.data.items.map((job) => {
                const status = demoStatus(job, jobs.data.reference_date);
                const shown = job.required_skills.slice(0, 4);
                return (
                  <section
                    key={job.id}
                    className={`k-job ${status === "Expired demo" ? "is-expired" : ""}`}
                  >
                    <header className="k-job-head">
                      <CompanyLogo company={job.company} />
                      <div className="min-w-0 flex-1">
                        <h2>{job.title}</h2>
                        <p>
                          {job.company.replace(/^Demo\s+/, "")} · {job.industry}
                        </p>
                      </div>
                      <span className="k-mock">Seeded / mock</span>
                    </header>
                    <p className="k-job-meta">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {job.location}
                      {!job.location.includes(job.country) ? `, ${job.country}` : ""}
                      <span className="k-dot" />
                      {human(job.work_mode)} · {human(job.employment_type)}
                      <span className="k-dot" />
                      {human(job.experience_level)}
                    </p>
                    <ul className="k-job-skills" aria-label="Required skills">
                      {shown.map((skill, index) => (
                        <li key={`${skill}-${index}`}>{skill}</li>
                      ))}
                      {job.required_skills.length > shown.length && (
                        <li className="is-more">+{job.required_skills.length - shown.length}</li>
                      )}
                    </ul>
                    <footer className="k-job-foot">
                      <div className="min-w-0">
                        <strong>{compensation(job)}</strong>
                        <span>
                          {job.employment_type === "internship" ? "Demo stipend" : "Demo salary"} ·
                          posted {formatDate(job.posted_date)}
                        </span>
                      </div>
                      <span
                        className={`k-job-status ${status === "Active at dataset date" ? "is-active" : ""}`}
                      >
                        {status}
                      </span>
                    </footer>
                    <div className="k-job-actions">
                      <details className="k-job-details">
                        <summary>Role details</summary>
                        <div>
                          <p>
                            {job.description ||
                              "Description intentionally omitted in this demonstration record."}
                          </p>
                          {job.preferred_skills.length > 0 && (
                            <p>Preferred: {job.preferred_skills.join(", ")}</p>
                          )}
                          <ul className="list-inside list-disc">
                            {job.responsibilities.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                          <p>
                            Department: {job.department || "Not specified"} · Company size:{" "}
                            {job.metadata.company_size
                              ? human(job.metadata.company_size)
                              : "Not specified"}{" "}
                            · Experience: {job.experience_years_min}–{job.experience_years_max}{" "}
                            years
                          </p>
                          <p>Tools: {job.tools_and_technologies.join(", ") || "Not specified"}</p>
                          <p>
                            Education: {job.education_requirements.join(" ") || "Not specified"}
                          </p>
                          <p>
                            {job.closing_date
                              ? `Demo closing: ${formatDate(job.closing_date)}`
                              : "Closing not specified"}{" "}
                            · Applications unavailable · placeholder URL only
                          </p>
                          {job.metadata.edge_cases.length > 0 && (
                            <p>
                              Evaluation examples: {job.metadata.edge_cases.map(human).join(", ")}
                            </p>
                          )}
                        </div>
                      </details>
                      <button
                        type="button"
                        className="k-btn"
                        disabled={busyJob === job.id}
                        onClick={() => void openInWorkspace(job)}
                      >
                        {busyJob === job.id ? "Opening…" : "Open in workspace"}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
          {jobs.data.total > 0 && (
            <nav aria-label="Job result pages" className="k-pager">
              <button className="k-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous page
              </button>
              <span className="text-xs">
                Page {page} of {Math.max(1, Math.ceil(jobs.data.total / jobs.data.page_size))}
              </span>
              <button
                className="k-btn"
                disabled={page * jobs.data.page_size >= jobs.data.total}
                onClick={() => setPage(page + 1)}
              >
                Next page
              </button>
            </nav>
          )}
        </>
      )}
    </>
  );
}

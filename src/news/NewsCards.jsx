import React from "react";
import { motion } from "framer-motion";
import { Calendar, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDay } from "@/lib/format";
import { STATE_NAMES, STATE_LIST, stateNewsPath } from "@/data/states";

// News cards, page buttons and the state list, shared by /news and /news/state/<state>.

const formatDate = (d) => formatDay(d);

// "Press Release · California"
export function storyLabel(story) {
  const state = story.state && STATE_NAMES[story.state];
  return [story.category, state].filter(Boolean).join(" · ");
}

export function articleUrl(story) {
  return `/news/${story.slug || story.id}`;
}

export function FeaturedArticle({ story, index }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: index * 0.1 }}
      className="bg-white shadow-md hover:shadow-xl transition-shadow duration-300 overflow-hidden flex flex-col"
    >
      <Link to={articleUrl(story)} className="flex flex-col flex-1">
        {story.image_url && (
          <div className="overflow-hidden" style={{ height: "260px" }}>
            <img
              src={story.image_url}
              alt={story.title}
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
            />
          </div>
        )}
        <div className="p-7 flex flex-col flex-1">
          <div className="flex items-center gap-3 mb-3">
            {storyLabel(story) && (
              <span className="text-brand text-xs tracking-[0.2em] uppercase font-semibold">
                {storyLabel(story)}
              </span>
            )}
            <span className="flex items-center text-gray-400 text-xs gap-1">
              <Calendar className="w-3 h-3" />
              {formatDate(story.publish_date)}
            </span>
          </div>
          <h3 className="text-[#0A1628] text-2xl font-bold leading-snug mb-3">
            {story.title}
          </h3>
          {story.excerpt && (
            <p className="text-gray-700 text-sm leading-relaxed mb-4 flex-1">
              {story.excerpt}
            </p>
          )}
          <span className="text-brand text-sm font-semibold flex items-center gap-1 hover:gap-2 transition-all w-fit mt-auto">
            Read More
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>
      </Link>
    </motion.article>
  );
}

export function SmallArticle({ story, index }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.05 }}
      className="bg-white shadow-sm hover:shadow-lg transition-shadow duration-300 overflow-hidden flex flex-col"
    >
      <Link to={articleUrl(story)} className="flex flex-col flex-1">
        {story.image_url && (
          <div className="overflow-hidden" style={{ height: "160px" }}>
            <img
              src={story.image_url}
              alt={story.title}
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
            />
          </div>
        )}
        <div className="p-5 flex flex-col flex-1">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {storyLabel(story) && (
              <span className="text-brand text-xs tracking-[0.15em] uppercase font-semibold">
                {storyLabel(story)}
              </span>
            )}
            <span className="flex items-center text-gray-400 text-xs gap-1">
              <Calendar className="w-3 h-3" />
              {formatDate(story.publish_date)}
            </span>
          </div>
          <h3 className="text-[#0A1628] text-base font-bold leading-snug mb-2 line-clamp-3">
            {story.title}
          </h3>
          {story.excerpt && (
            <p className="text-gray-700 text-xs leading-relaxed mb-3 flex-1 line-clamp-3">
              {story.excerpt}
            </p>
          )}
          <span className="text-brand text-xs font-semibold flex items-center gap-1 hover:gap-2 transition-all w-fit mt-auto">
            Read More
            <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </Link>
    </motion.article>
  );
}


// Page buttons: first, last, and two either side of the current page.
export function NewsPagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  const buttons = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 2) buttons.push(p);
    else if (buttons[buttons.length - 1] !== "…") buttons.push("…");
  }
  const navCls = "flex items-center gap-1 px-4 py-2 border border-gray-300 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors";
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 mt-16">
      <button onClick={() => onPage(page - 1)} disabled={page === 1} className={navCls}>
        <ChevronLeft className="w-4 h-4" /> Previous
      </button>
      {buttons.map((p, i) => p === "…" ? (
        <span key={`gap-${i}`} className="w-9 text-center text-gray-400">…</span>
      ) : (
        <button
          key={p}
          onClick={() => onPage(p)}
          className={`w-9 h-9 text-sm font-semibold border transition-colors ${
            p === page ? "bg-brand border-brand text-white" : "border-gray-300 text-gray-600 hover:bg-gray-100"
          }`}
        >
          {p}
        </button>
      ))}
      <button onClick={() => onPage(page + 1)} disabled={page === totalPages} className={navCls}>
        Next <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

// "Press Releases by State": every state that has published stories, in three columns.
// counts: [{ state: "CA", stories: 217 }]. current: the state being viewed (not linked).
export function StatesDirectory({ counts = [], current, title = "Press Releases by State" }) {
  const byCode = Object.fromEntries(counts.map((c) => [c.state, c.stories]));
  const states = STATE_LIST.filter((s) => byCode[s.code]);
  if (!states.length) return null;
  return (
    <section className="mt-20" aria-labelledby="news-states-heading">
      <div className="flex items-center gap-3 mb-8">
        <h2 id="news-states-heading" className="text-[#0A1628] text-sm tracking-[0.25em] uppercase font-semibold">{title}</h2>
        <div className="flex-1 h-px bg-gray-200" />
      </div>
      <ul className="columns-1 sm:columns-3 gap-8">
        {states.map((s) => (
          <li key={s.code} className="break-inside-avoid py-1.5">
            {s.code === current ? (
              <span className="text-[#0A1628] font-semibold text-sm">{s.name} <span className="text-gray-400 font-normal">({byCode[s.code]})</span></span>
            ) : (
              <Link to={stateNewsPath(s.code)} className="text-gray-700 text-sm hover:text-brand transition-colors">
                {s.name} <span className="text-gray-400">({byCode[s.code]})</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

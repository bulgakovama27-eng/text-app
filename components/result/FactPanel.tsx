"use client";

import { AlertTriangle, Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { facts as factText } from "@/content/ru";
import type { FactGroup, FactItem } from "@/lib/types";

interface FactPanelProps {
  groups: FactGroup[];
  onLocate: (normalized: string) => void;
}

const STATUS_LABEL: Record<FactItem["status"], string> = {
  kept: factText.kept,
  missing: factText.missing,
  added: factText.added,
  changed: factText.changed,
};

export function FactPanel({ groups, onLocate }: FactPanelProps) {
  const [open, setOpen] = useState<string[]>(() =>
    groups.filter((group) => group.status === "warn").map((group) => group.id),
  );

  const toggle = (id: string) => {
    setOpen((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  const warnCount = groups.filter((group) => group.status === "warn").length;

  return (
    <section className="facts" id="facts" aria-labelledby="facts-title">
      <div className="facts__head">
        <h3 className="facts__title" id="facts-title">
          {factText.title}
        </h3>
        <p className={`facts__summary${warnCount > 0 ? " facts__summary--warn" : ""}`}>
          {warnCount > 0 ? factText.summaryWarn(warnCount) : factText.allOk}
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="facts__all">
          <Check size={16} strokeWidth={2} aria-hidden="true" />
          {factText.allPreserved}
        </p>
      ) : (
        <ul className="facts__list">
          {groups.map((group) => {
            const expanded = open.includes(group.id);
            const panelId = `facts-${group.id}`;
            return (
              <li className="fact-group" key={group.id}>
                <button
                  type="button"
                  className="fact-group__row"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => toggle(group.id)}
                >
                  <span className="fact-group__name">{group.label}</span>
                  <span className="fact-group__count">{group.items.length}</span>
                  <span className={`pill pill--${group.status === "ok" ? "ok" : "warn"}`}>
                    {group.status === "ok" ? (
                      <Check size={14} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                    )}
                    {group.status === "ok" ? factText.statusOk : factText.statusWarn}
                  </span>
                  <ChevronDown
                    className="fact-group__chevron"
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>

                {expanded ? (
                  <ul className="fact-items" id={panelId}>
                    {group.items.map((item) => {
                      const bad = item.status !== "kept";
                      return (
                        <li
                          key={`${item.normalized}-${item.status}`}
                          className={`fact-item${bad ? " fact-item--warn" : ""}`}
                        >
                          {bad ? (
                            <button
                              type="button"
                              className="fact-item__link"
                              onClick={() => onLocate(item.normalized)}
                              title={factText.showInText}
                            >
                              {item.value}
                            </button>
                          ) : (
                            <span className="fact-item__value">{item.value}</span>
                          )}

                          {item.replacement ? (
                            <span className="fact-item__value">→ {item.replacement}</span>
                          ) : null}

                          <span className="fact-item__count">
                            {item.countIn} → {item.countOut}
                          </span>

                          {bad ? (
                            <span className="fact-item__status">{STATUS_LABEL[item.status]}</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { vi } from "vitest";
import App from "../App";
import { apiClient } from "../api/client";
import type { ItemPublic, NotificationPublic } from "../types";

const SAMPLE_ITEMS: ItemPublic[] = [
  {
    id: "item-1",
    report_type: "LOST",
    status: "MATCHED",
    title: "Navy Herschel Canvas Backpack",
    description: "Lost near Main Library 2nd floor.",
    category: "Bags",
    location_name: "Main Library 2nd Floor",
    location_zone: "Library",
    event_time: "2026-12-08T08:00:00Z",
    contact_hint: "mr***@campus.edu",
    image_url: "/api/v1/seed-assets/navy_backpack.svg",
    vision_colors: ["navy", "blue"],
    vision_brand: "Herschel",
    vision_visible_features: ["canvas backpack", "brass zipper"],
    private_distinguishing_marks: null,
    alt_text: "Navy Herschel canvas backpack with front pocket",
    vision_source: "seed",
    created_at: "2026-12-08T08:05:00Z",
    updated_at: "2026-12-08T08:05:00Z",
  },
];

const SAMPLE_NOTIFICATIONS: NotificationPublic[] = [
  {
    id: "notif-1",
    item_id: "item-1",
    match_id: "match-1",
    recipient_handle: "mrivera@campus.edu",
    event_type: "MATCH_FOUND",
    title: "Potential match found (89%)",
    message: "Your backpack matched a found daypack near Main Library.",
    handover_code: null,
    is_read: false,
    created_at: "2026-12-08T09:00:00Z",
  },
];

describe("App consumer portal, navigation, themes, and WCAG audit", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove("dark");
    window.localStorage.clear();
    window.history.replaceState({}, "", "/");

    vi.spyOn(apiClient, "getHealth").mockResolvedValue({
      status: "ok",
      db_ok: true,
      gemini_configured: false,
    });
    vi.spyOn(apiClient, "listItems").mockResolvedValue({
      items: SAMPLE_ITEMS,
      total: 1,
      limit: 12,
      offset: 0,
    });
    vi.spyOn(apiClient, "listMatches").mockResolvedValue({
      matches: [
        {
          id: "match-1",
          lost_item_id: "item-1",
          found_item_id: "item-2",
          visual_score: 0.9,
          text_score: 0.85,
          location_score: 0.85,
          time_score: 0.95,
          total_score: 0.89,
          rationale: "Matched backpack pair near Main Library",
          status: "PENDING",
          lost_item: SAMPLE_ITEMS[0],
          found_item: {
            ...SAMPLE_ITEMS[0],
            id: "item-2",
            report_type: "FOUND",
            title: "Dark Blue Canvas Daypack",
          },
          created_at: "2026-12-08T09:00:00Z",
        },
      ],
      total: 1,
      limit: 50,
      offset: 0,
    });
    vi.spyOn(apiClient, "listNotifications").mockResolvedValue({
      notifications: SAMPLE_NOTIFICATIONS,
      unread_count: 1,
      total: 1,
      limit: 25,
      offset: 0,
    });
    vi.spyOn(apiClient, 'authLogin').mockResolvedValue({
      access_token: 'demo.jwt.token',
      token_type: 'bearer',
      user: {
        id: 'u-demo',
        full_name: 'Maheedhar A.',
        email: 'maheedhar@campus.edu',
        campus_id: 'STU-2026-041',
        created_at: '2026-12-08T08:00:00Z',
      },
    });
    vi.spyOn(apiClient, 'authMe').mockResolvedValue({
      id: 'u-demo',
      full_name: 'Maheedhar A.',
      email: 'maheedhar@campus.edu',
      campus_id: 'STU-2026-041',
      created_at: '2026-12-08T08:00:00Z',
    });
    vi.spyOn(apiClient, "listTraces").mockResolvedValue({
      traces: [
        {
          id: "t-1",
          trace_group_id: "g-1",
          item_id: "item-1",
          match_id: "match-1",
          agent_name: "VisionAgent",
          step_order: 1,
          status: "SUCCESS",
          input_summary: { title: "Navy Herschel Canvas Backpack" },
          output_summary: { category: "Bags", colors: ["navy", "blue"] },
          confidence: 0.9,
          duration_ms: 12,
          created_at: "2026-12-08T09:00:00Z",
        },
        {
          id: "t-2",
          trace_group_id: "g-1",
          item_id: "item-1",
          match_id: "match-1",
          agent_name: "MatcherAgent",
          step_order: 2,
          status: "SUCCESS",
          input_summary: { threshold: 0.55 },
          output_summary: { matches_found: 1 },
          confidence: 0.89,
          duration_ms: 28,
          created_at: "2026-12-08T09:00:01Z",
        },
      ],
      total: 2,
    });
  });

  it("renders Home hero, consumer metrics, landmarks, alt text, and service status", async () => {
    render(<App />);

    expect(
      screen.getByRole("link", { name: /skip to main content/i }),
    ).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: /primary navigation/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();

    expect(screen.getByText("Campus Lost & Found Portal")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /reuniting lost belongings with smart ai matching/i,
      }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText("Navy Herschel Canvas Backpack"),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByAltText("Navy Herschel canvas backpack with front pocket"),
    ).toBeInTheDocument();
    expect(screen.getByText("Open Reports")).toBeInTheDocument();
    expect(screen.getByText("Smart Matches Found")).toBeInTheDocument();
    expect(screen.getByText("Verified Recoveries")).toBeInTheDocument();
    expect(screen.getByText("Avg Match Speed")).toBeInTheDocument();
    expect(screen.getByText("20 ms")).toBeInTheDocument();
    expect(screen.getByText(/service online/i)).toBeInTheDocument();
  });

  it("navigates across Home, Browse Directory, Smart Matches, and How It Works", async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole("navigation", {
      name: /primary navigation/i,
    });
    const homeLink = within(primaryNav).getByRole("link", { name: /^home$/i });
    expect(homeLink).toHaveAttribute("aria-current", "page");

    // Navigate to Browse Directory (/browse)
    await user.click(
      within(primaryNav).getByRole("link", { name: /browse directory/i }),
    );
    expect(window.location.pathname).toBe("/browse");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /campus lost & found directory/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(primaryNav).getByRole("link", { name: /browse directory/i }),
    ).toHaveAttribute("aria-current", "page");

    const searchBox = screen.getByLabelText(/search items/i);
    await user.type(searchBox, "Herschel");
    await waitFor(() => {
      expect(apiClient.listItems).toHaveBeenCalledWith(
        expect.objectContaining({ q: "Herschel" }),
      );
    });

    // Navigate to Smart Matches (/matches)
    await user.click(
      within(primaryNav).getByRole("link", { name: /smart matches/i }),
    );
    expect(window.location.pathname).toBe("/matches");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /smart matches & ownership verification/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/89% overall match/i)).toBeInTheDocument();
    expect(screen.getByText(/category: bags/i)).toBeInTheDocument();
    expect(screen.getByText(/zone: library/i)).toBeInTheDocument();

    // Navigate back to Browse Directory via hotspot on Home
    await user.click(within(primaryNav).getByRole("link", { name: /^home$/i }));
    const hotspotGroup = screen.getByRole("group", {
      name: /filter by campus location/i,
    });
    await user.click(
      within(hotspotGroup).getByRole("button", { name: /central library/i }),
    );
    expect(window.location.pathname).toBe("/browse");
    await waitFor(() => {
      expect(apiClient.listItems).toHaveBeenCalledWith(
        expect.objectContaining({ q: "Library" }),
      );
    });

    // Navigate to How It Works (/how-it-works)
    await user.click(
      within(primaryNav).getByRole("link", { name: /how it works/i }),
    );
    expect(window.location.pathname).toBe("/how-it-works");
    expect(
      screen.getByRole("heading", { level: 1, name: /how findguard works/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1\. photo & details indexed/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2\. cross-campus match found/i),
    ).toBeInTheDocument();
  });

  it("passes automated axe-core WCAG 2.1 AA audit in Light and Dark themes", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText("Navy Herschel Canvas Backpack"),
      ).toBeInTheDocument();
    });

    const lightAudit = await axe.run(container, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    expect(lightAudit.violations).toEqual([]);

    const themeButton = screen.getByRole("button", {
      name: /switch to dark theme/i,
    });
    expect(themeButton).toHaveAttribute("aria-pressed", "false");
    await user.click(themeButton);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("findguard-theme")).toBe("dark");
    expect(
      screen.getByRole("button", { name: /switch to light theme/i }),
    ).toHaveAttribute("aria-pressed", "true");

    const darkAudit = await axe.run(container, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    expect(darkAudit.violations).toEqual([]);
  });

  it('redirects unauthenticated report action to /login, supports 1-Click Demo Login, and passes WCAG in Light & Dark', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Navy Herschel Canvas Backpack')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /report item/i }));
    expect(window.location.pathname).toBe('/login');
    expect(
      screen.getByRole('heading', { level: 1, name: /sign in to findguard/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /please sign in to submit a lost or found report/i,
    );

    const loginLightAudit = await axe.run(container, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    });
    expect(loginLightAudit.violations).toEqual([]);

    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    const loginDarkAudit = await axe.run(container, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    });
    expect(loginDarkAudit.violations).toEqual([]);

    await user.click(screen.getByRole('button', { name: /1-click demo student login/i }));
    await waitFor(() => {
      expect(apiClient.authLogin).toHaveBeenCalledWith({
        email: 'maheedhar@campus.edu',
        password: 'CampusDemo@2026',
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Maheedhar A.')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /submit lost or found report/i })).toBeInTheDocument();
  });
});

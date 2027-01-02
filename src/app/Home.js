"use client";

import { shortenSourcesCombined } from "../lib/document-budget";
import { createProjectWriter, recoveryKey, clearMatchingDraft } from "../lib/project-save.mjs";
import { observeHomepage, reportExperience } from "../lib/client-metrics";
import { reviewDraft } from "../lib/draft-review.mjs";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { countChapterWords } from "../lib/word-count";
import { formatReference } from "../lib/references";
import { buildChapters, exportWarnings, getSampleDedication, getSampleAcknowledgements, getSampleAbstract } from "../lib/nigerian-format";
import { sanitizeOrConvertMermaid, getDefaultChapterFlowchart, extractDiagramFromContent } from "../lib/diagram-utils";
import { sanitizeAcademicDraft } from "../lib/clean-draft";
import { calculateSamplingPlan, DEFAULT_SAMPLING_PLAN } from "../lib/methodology";
import { getAccountSession, registerAccount, signInAccount, signOutAccount, updateAccountProfile } from "./actions/auth";

import dynamic from "next/dynamic";
import Landing from "./Landing";
const Beta = dynamic(() => import("./Beta"));
const Dashboard = dynamic(() => import("./Dashboard"));
const Studio = dynamic(() => import("./Studio"));
import ProjectSetup from "./ProjectSetup";
const VisualStudio = dynamic(() => import("./VisualStudio"));
const TableEditor = dynamic(() => import("./TableEditor"));
const DiagramEditor = dynamic(() => import("./DiagramEditor"));
const ApiKeys = dynamic(() => import("./ApiKeys"));
const ExportOptions = dynamic(() => import("./ExportOptions"));
const Profile = dynamic(() => import("./Profile"));
import Account from "./Account";

const EMPTY_PROJECT = {
  id: "",
  title: "",
  shortTitle: "",
  studentName: "",
  matricNumber: "",
  department: "",
  faculty: "",
  institution: "",
  degree: "",
  citationStyle: "APA 7th Edition",
  supervisor: "",
  targetDate: "",
  projectType: "empirical",
  methodologySampling: DEFAULT_SAMPLING_PLAN,
  chapters: buildChapters("standard"),
  frontMatter: {
    dedication: getSampleDedication(),
    acknowledgements: getSampleAcknowledgements()
  },
  appendices: "",
  references: [],
  supervisorNotes: []
};

function MermaidDiagram({ code, id }) {
  const containerRef = useRef(null);
  const [error, setError] = useState(null);

  const cleanCode = useMemo(() => sanitizeOrConvertMermaid(code), [code]);

  useEffect(() => {
    let isMounted = true;
    if (!containerRef.current) return;

    if (!cleanCode) {
      containerRef.current.innerHTML = "";
      setError(null);
      return;
    }

    import("mermaid")
      .then(({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
        const safeId = (id || Math.random().toString(36).substring(7)).replace(/[^a-zA-Z0-9_-]/g, "_");
        const uniqueId = `mermaid_fig_${safeId}_${Math.floor(Math.random() * 100000)}`;
        return mermaid.render(uniqueId, cleanCode);
      })
      .then((res) => {
        if (isMounted && containerRef.current) {
          containerRef.current.innerHTML = res.svg;
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) setError(err.message);
      });

    return () => {
      isMounted = false;
    };
  }, [cleanCode, id]);

  if (error) {
    return (
      <div className="academic-diagram-fallback" style={{ margin: "16px 0", padding: "16px", background: "rgba(15, 23, 42, 0.75)", border: "1px solid rgba(139, 92, 246, 0.35)", borderRadius: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "0.8rem", color: "var(--violet-300)" }}>
          <span style={{ fontWeight: 600 }}>📊 Methodological / System Framework Diagram</span>
          <span style={{ fontSize: "0.72rem", color: "#f87171" }}>Syntax note: Monospace fallback rendered</span>
        </div>
        <pre style={{ margin: 0, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace", fontSize: "0.82rem", color: "#38bdf8", lineHeight: "1.45", overflowX: "auto", whiteSpace: "pre-wrap" }}>
          {cleanCode || code}
        </pre>
      </div>
    );
  }

  return <div ref={containerRef} className="mermaid-render-target" />;
}

function getSectionHeadings(content = "") {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) =>
      line.length > 0 &&
      line.length <= 160 &&
      /^(?:\d+(?:\.\d+)*[.)]?\s+\S.+|chapter\s+\w+\b.*)$/i.test(line)
    );
}

const CONSISTENCY_REVIEW_ITEMS = [
  {
    id: "questions-methods",
    title: "Research questions and methods",
    chapters: [1, 3],
    prompt: "Check that Chapter 3 explains how evidence will answer each research question from Chapter 1."
  },
  {
    id: "objectives-findings",
    title: "Objectives and findings",
    chapters: [1, 4],
    prompt: "Check that Chapter 4 reports a finding for each research objective in Chapter 1."
  },
  {
    id: "findings-conclusions",
    title: "Findings and conclusions",
    chapters: [4, 5],
    prompt: "Check that Chapter 5 conclusions follow from the findings reported in Chapter 4."
  },
  {
    id: "scope-throughout",
    title: "Scope and key terms",
    chapters: [1, 2, 3, 4, 5],
    prompt: "Check that the study population, location, variables, and key terms stay consistent throughout."
  }
];

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [betaOpen, setBetaOpen] = useState(false);
  const [activeView, setActiveView] = useState("landing"); // 'landing' | 'dashboard' | 'studio'
  const [project, setProject] = useState(EMPTY_PROJECT);
  const [savedProjects, setSavedProjects] = useState([]);
  const [projectsError, setProjectsError] = useState("");
  const [loadingProjectId, setLoadingProjectId] = useState("");
  const [accountUser, setAccountUser] = useState(null);
  const [accountReady, setAccountReady] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const accountMenuRef = useRef(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountMode, setAccountMode] = useState("sign-in");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [accountNotice, setAccountNotice] = useState("");
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const [currentChapter, setCurrentChapter] = useState(1);
  const [editorText, setEditorText] = useState("");
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [retrySave, setRetrySave] = useState(0);
  const chapterBusy = useRef(false);
  const currentDraft = useRef(null);
  useEffect(() => {
    currentDraft.current = {project, currentChapter};
  }, [project, currentChapter]);

  useEffect(observeHomepage, []);
  const [saveStatus, setSaveStatus] = useState("All changes saved locally");
  const [aiFeedback, setAiFeedback] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [guidelineFile, setGuidelineFile] = useState(null);
  const [sourceFiles, setSourceFiles] = useState([]);
  const [projectContext, setProjectContext] = useState(null);
  const [formError, setFormError] = useState("");
  const [allowAiProcessing, setAllowAiProcessing] = useState(false);
  const [visualPlan, setVisualPlan] = useState([]);
  const [diagramCode, setDiagramCode] = useState("");
  const [isFlowchartCardVisible, setIsFlowchartCardVisible] = useState(true);
  const [refinementRequest, setRefinementRequest] = useState("");
  const [supervisorFeedbackError, setSupervisorFeedbackError] = useState("");
  const [pendingSupervisorDraft, setPendingSupervisorDraft] = useState(null);
  const [generatedImages, setGeneratedImages] = useState({});
  const [imageLoadingIndex, setImageLoadingIndex] = useState(null);
  const [isOutlineLoading, setIsOutlineLoading] = useState(false);
  const [isAbstractLoading, setIsAbstractLoading] = useState(false);
  const [newStructure, setNewStructure] = useState("standard");
  const [projectSetupMode, setProjectSetupMode] = useState("new");
  const [chapterFiles, setChapterFiles] = useState([null, null, null]);
  const [sourceQuery, setSourceQuery] = useState("");
  const [sourceResults, setSourceResults] = useState([]);
  const [isSearchingSources, setIsSearchingSources] = useState(false);
  const [sourceSearchError, setSourceSearchError] = useState("");
  const [relatedSourceResults, setRelatedSourceResults] = useState([]);
  const [isSuggestingSources, setIsSuggestingSources] = useState(false);
  const [relatedSourceError, setRelatedSourceError] = useState("");
  const diagramPreviewRef = useRef(null);

  useEffect(() => {
    if (!isAccountMenuOpen) return;
    const handlePointerDown = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) setIsAccountMenuOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsAccountMenuOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  // Word-friendly Editor & Preview State
  const [editorViewMode, setEditorViewMode] = useState("editor"); // 'editor' | 'preview'
  const editorTextareaRef = useRef(null);

  // API Key Pool Management State
  const [keysStatus, setKeysStatus] = useState({ totalKeys: 3, activeKeyIndex: 0, keys: [] });
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");
  const [customKeyError, setCustomKeyError] = useState("");

  // Export Modal State (Chapters 1-3 Proposal vs Full Project)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Table Builder State
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [tableCaption, setTableCaption] = useState("Table 1.1: Project Table");
  const [tableHeaders, setTableHeaders] = useState(["Column 1", "Column 2", "Column 3"]);
  const [tableRowsData, setTableRowsData] = useState([["", "", ""]]);
  const [tableError, setTableError] = useState("");

  // Diagram Studio State
  const [isDiagramModalOpen, setIsDiagramModalOpen] = useState(false);
  const [diagramModalCaption, setDiagramModalCaption] = useState("Figure 4.1: Research Process Flowchart");
  const [diagramModalCode, setDiagramModalCode] = useState(
    `graph TD\n  Start([Research Problem]) --> Review[Literature Review]\n  Review --> Method[Methodology & Data Collection]\n  Method --> Analysis[Empirical Data Analysis]\n  Analysis --> Results[Results & Discussion]\n  Results --> End([Conclusion & Recommendations])`
  );
  const diagramModalPreviewRef = useRef(null);
  const [isVisualStudioOpen, setIsVisualStudioOpen] = useState(false);
  const [visualKind, setVisualKind] = useState("table");
  const [visualDescription, setVisualDescription] = useState("");
  const [visualSuppliedData, setVisualSuppliedData] = useState("");
  const [visualGenerating, setVisualGenerating] = useState(false);
  const [visualError, setVisualError] = useState("");
  const [visualNotes, setVisualNotes] = useState("");
  const [visualTargetChapter, setVisualTargetChapter] = useState("1");
  const [visualInsertPosition, setVisualInsertPosition] = useState("cursor");
  const [visualTargetHeading, setVisualTargetHeading] = useState("");
  const [visualPreviewError, setVisualPreviewError] = useState("");
  const visualPreviewRef = useRef(null);

  // New Project Form State
  const [newTitle, setNewTitle] = useState("");
  const [newTopicInterest, setNewTopicInterest] = useState("");
  const [topicIdeas, setTopicIdeas] = useState([]);
  const [selectedTopicIdea, setSelectedTopicIdea] = useState(null);
  const [topicOnly, setTopicOnly] = useState(false);
  const [topicsAfterAuth, setTopicsAfterAuth] = useState(false);
  const topicRequest = useRef(0);
  const [topicConsent, setTopicConsent] = useState(false);
  const [topicIdeasLoading, setTopicIdeasLoading] = useState(false);
  const [topicAssistError, setTopicAssistError] = useState("");
  const [newDept, setNewDept] = useState("");
  const [newDegree, setNewDegree] = useState("B.Sc. Final Year Project");
  const [newInstitution, setNewInstitution] = useState("");
  const [newCitation, setNewCitation] = useState("APA 7th Edition");
  const [newStudentName, setNewStudentName] = useState("");
  const [newMatricNumber, setNewMatricNumber] = useState("");
  const [newFaculty, setNewFaculty] = useState("");
  const [newSupervisor, setNewSupervisor] = useState("");
  const [newTargetDate, setNewTargetDate] = useState("");

  const writer = useRef(null);
  const lastSaved = useRef(null);
  const dirty = useRef(false);
  const started = useRef(false);

  const persist = async (snapshot) => {
    const owner = accountUser.id;
    const serialized = JSON.stringify(snapshot);
    const result = await writer.current.save(snapshot);
    if (writer.current?.owner !== owner) return result;
    lastSaved.current = snapshot;
    try {
      clearMatchingDraft(sessionStorage, recoveryKey(owner), serialized);
    } catch {}
    return result;
  };

  const applyLoadedProject = (loadedProject, revision) => {
    lastSaved.current = loadedProject;
    dirty.current = false;
    if (revision) writer.current.remember(loadedProject.id, revision);
    if (loadedProject?.chapters) {
      Object.keys(loadedProject.chapters).forEach((chapterNumber) => {
        const content = loadedProject.chapters[chapterNumber]?.content;
        if (content) loadedProject.chapters[chapterNumber].content = sanitizeAcademicDraft(content);
      });
    }

    setProject(loadedProject || EMPTY_PROJECT);
    setEditorText(loadedProject?.chapters?.[currentChapter]?.content || "");
    setProjectContext(loadedProject?.projectContext || null);
    setRelatedSourceResults([]);
    setRelatedSourceError("");
  };

  const restoreGuest = () => {
    try {
      const saved = localStorage.getItem("projectpilot_project");
      if (saved) applyLoadedProject(JSON.parse(saved));
    } catch {
      setSaveStatus("Could not read the draft on this device.");
    }
  };

  const loadAccountProject = async () => {
    const accountResult = await getAccountSession();
    if (accountResult.error) throw new Error(accountResult.error);
    const user = accountResult.user;
    if (!user) {
      setAccountUser(null);
      setAccountReady(false);
      setSavedProjects([]);
      restoreGuest();
      return null;
    }

    const currentWriter = { ...createProjectWriter(user.id), owner: user.id };
    writer.current = currentWriter;
    applyLoadedProject(EMPTY_PROJECT);
    setAccountUser(user);
    setAccountReady(false);
    let latest;
    const fetchProjects = async () => {
      const response = await fetch("/api/projects?include=latest");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load your saved projects.");
      latest = result.latest;
      return result.projects || [];
    };

    let projects = await fetchProjects();
    if (writer.current !== currentWriter) return null;
    let guest, recovery;
    try { guest = localStorage.getItem("projectpilot_project"); } catch {}
    try { recovery = sessionStorage.getItem(recoveryKey(user.id)); } catch {}
    let preferred;
    if (recovery) {
      const draft = JSON.parse(recovery);
      if (window.confirm("Recover unsaved changes to " + draft.title + " as a separate project? Cancel discards this tab's backup.")) {
        const copy = { ...draft, id: crypto.randomUUID(), title: draft.title + " (recovered)" };
        await currentWriter.save(copy);
        preferred = copy.id;
      }
      clearMatchingDraft(sessionStorage, recoveryKey(user.id), recovery);
    }
    if (guest && window.confirm("Import the guest project saved on this browser into your account? Only import your own work. Cancel leaves it on this device.")) {
      const draft = JSON.parse(guest);
      if (draft?.id) {
        const copy = { ...draft, id: crypto.randomUUID() };
        await currentWriter.save(copy);
        preferred = copy.id;
        clearMatchingDraft(localStorage, "projectpilot_project", guest);
      }
    }
    if (preferred) projects = await fetchProjects();
    if (writer.current !== currentWriter) return null;
    setSavedProjects(projects);
    setProjectsError("");
    const projectToOpen = projects.find((item) => item.id === preferred) || projects[0];

    if (!projectToOpen) {
      applyLoadedProject(EMPTY_PROJECT);
      setAccountReady(true);
      return user;
    }

    if (latest?.project?.id === projectToOpen.id && latest.revision) {
      applyLoadedProject(latest.project, latest.revision);
      setAccountReady(true);
      return user;
    }

    const projectResponse = await fetch(`/api/projects?id=${encodeURIComponent(projectToOpen.id)}`);
    const projectResult = await projectResponse.json();
    if (!projectResponse.ok) {
      throw new Error(projectResult.error || "Could not load your saved project.");
    }

    if (writer.current !== currentWriter) return null;
    applyLoadedProject(projectResult.project, projectResult.revision);
    setAccountReady(true);
    return user;
  };

  const openSavedProject = async (projectId) => {
    if (projectId === project.id) {
      setActiveView("studio");
      return;
    }

    setLoadingProjectId(projectId);
    setProjectsError("");
    try {
      if (accountReady && project.id && dirty.current) {
        const saveResult = await persist(project);
        setSavedProjects((currentProjects) => currentProjects.map((savedProject) =>
          savedProject.id === project.id
            ? { ...savedProject, updatedAt: saveResult.updatedAt }
            : savedProject
        ));
      }

      const response = await fetch(`/api/projects?id=${encodeURIComponent(projectId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not open this project.");

      applyLoadedProject(result.project, result.revision);
      setCurrentChapter(1);
      setActiveView("studio");
    } catch (error) {
      setProjectsError(error.message || "Could not open this project.");
    } finally {
      setLoadingProjectId("");
    }
  };

  const updateProjectCompletion = async (projectId, completed) => {
    setProjectsError("");
    try {
      const response = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, completed })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this project.");

      setSavedProjects((currentProjects) => currentProjects.map((savedProject) =>
        savedProject.id === projectId
          ? { ...savedProject, completedAt: result.completedAt }
          : savedProject
      ));
    } catch (error) {
      setProjectsError(error.message || "Could not update this project.");
    }
  };

  const handleAccountSubmit = async (event) => {
    event.preventDefault();
    setAccountError("");
    setAccountNotice("");
    setAccountBusy(true);

    try {
      const formData = new FormData(event.currentTarget);
      const result = accountMode === "sign-up"
        ? await registerAccount(formData)
        : await signInAccount(formData);

      if (result.error) {
        setAccountError(result.error);
        return;
      }

      if (accountMode === "sign-up") {
        if (!isNewProjectModalOpen) setTopicsAfterAuth(true);
        setAccountMode("sign-in");
        setShowAccountPassword(false);
        const user = await loadAccountProject();
        if (user) {
          setIsAccountModalOpen(false);
          setShowAccountPassword(false);
          setActiveView("dashboard");
          if (!isNewProjectModalOpen || topicsAfterAuth) openTopics();
        } else {
          setAccountNotice("Account created. Sign in to sync your project progress.");
        }
      } else {
        const user = await loadAccountProject();
        if (user) {
          setIsAccountModalOpen(false);
          setShowAccountPassword(false);
          setAccountNotice("");
          setActiveView("dashboard");
          if (topicsAfterAuth) openTopics();
        } else {
          setAccountError("Your account is not signed in yet. Please try again.");
        }
      }
    } catch (error) {
      setAccountError(error.message || "Account request failed. Please try again.");
    } finally {
      setAccountBusy(false);
    }
  };

  const handleAccountSignOut = async () => {
    setIsAccountMenuOpen(false);
    setAccountBusy(true);
    setAccountError("");
    try {
      if (accountReady && project.id && dirty.current) {
        try {
          await persist(project);
        } catch (error) {
          if (!window.confirm(error.message + " Sign out anyway? Unsaved edits may be lost when you close this tab.")) return;
        }
      }
      const result = await signOutAccount();
      if (result.error) {
        setAccountError(result.error);
        setIsAccountModalOpen(true);
        return;
      }

      writer.current = null;
      setAccountUser(null);
      setAccountReady(false);
      setSavedProjects([]);
      applyLoadedProject(EMPTY_PROJECT);
      restoreGuest();
      setActiveView("landing");
      setSaveStatus("Signed out");
    } catch (error) {
      setAccountError(error.message || "Could not sign out.");
      setIsAccountModalOpen(true);
    } finally {
      setAccountBusy(false);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileBusy(true);
    try {
      const result = await updateAccountProfile(new FormData(event.currentTarget));
      if (result.error) {
        setProfileError(result.error);
        return;
      }
      setAccountUser((user) => user ? { ...user, name: result.name } : user);
      setIsProfileModalOpen(false);
    } catch (error) {
      setProfileError(error.message || "Could not update your profile.");
    } finally {
      setProfileBusy(false);
    }
  };

  // Load from localStorage on mount
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    setMounted(true);
    if (new URLSearchParams(location.search).get("signin") === "1") {
      setAccountMode("sign-in");
      setIsAccountModalOpen(true);
      history.replaceState(null, "", "/");
    }
    fetch("/api/page-view?path=%2F", { method: "POST", keepalive: true }).catch(() => {});
    const topicEntry = new URLSearchParams(location.search).get("topics") === "1";
    loadAccountProject().then(user => {
      if (!topicEntry) return;
      history.replaceState(null, "", "/");
      if (user) openTopics();
      else startTopics();
    }).catch((error) => {
      if (!writer.current) restoreGuest();
      setProjectsError(error.message || "Could not load your saved projects.");
      setSaveStatus(error.message || "Could not connect to your account.");
    });
  }, []);

  useEffect(() => {
    if (!accountUser?.isAdmin) {
      setIsKeyModalOpen(false);
      setCustomApiKey("");
      return;
    }
    // Query API key pool status
    fetch("/api/api-status")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.totalKeys) setKeysStatus(data);
      })
      .catch(() => {});

    try {
      const storedKey = localStorage.getItem("projectpilot_custom_api_key");
      if (storedKey) setCustomApiKey(storedKey);
    } catch {}
  }, [accountUser?.id, accountUser?.isAdmin]);

  useEffect(() => {
    if (!mounted || !project.id) return;

    if (!accountUser) {
      try {
        if (lastSaved.current !== project) localStorage.setItem("projectpilot_project", JSON.stringify(project));
        setSaveStatus("Saved on this device");
      } catch {
        setSaveStatus("Could not save this project on this device");
      }
      return;
    }

    if (!accountReady) return;
    if (lastSaved.current === project) {
      setSaveStatus("Saved to your account");
      return;
    }
    dirty.current = true;
    let backedUp = false;
    try {
      sessionStorage.setItem(recoveryKey(accountUser.id), JSON.stringify(project));
      backedUp = true;
    } catch {}
    const retry = () => { if (dirty.current) setRetrySave(v => v + 1); };
    window.addEventListener("online", retry);
    setSaveStatus(navigator.onLine ? "Unsaved changes" : "Offline. Reconnect to save.");
    const warn = (event) => {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);

    let cancelled = false;
    const timeout = setTimeout(async () => {
      if (!navigator.onLine) {
        setSaveStatus(backedUp ? "Offline. Keep this tab open until your changes sync." : "Offline. No backup available. Keep this tab open.");
        return;
      }
      setSaveStatus("Saving to your account...");
      try {
        const result = await persist(project);
        if (!cancelled) {
          dirty.current = false;
          setSavedProjects((currentProjects) => {
            const existing = currentProjects.find((savedProject) => savedProject.id === project.id);
            const savedSummary = {
              id: project.id,
              title: project.title,
              department: project.department,
              institution: project.institution,
              updatedAt: result.updatedAt,
              completedAt: result.completedAt
            };
            const updatedProjects = [
              savedSummary,
              ...currentProjects.filter((savedProject) => savedProject.id !== project.id)
            ];
            if (existing?.completedAt && !result.completedAt) {
              savedSummary.completedAt = existing.completedAt;
            }
            return updatedProjects;
          });
          setSaveStatus("Saved to your account");
        }
      } catch (error) {
        if (!cancelled) setSaveStatus(`Cloud save failed: ${error.message || "Please retry."}${backedUp ? "" : " No local backup. Keep this tab open and copy your work."}`);
      }
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", retry);
    };
  }, [accountReady, accountUser, mounted, project, retrySave]);

  // Timer for live generation progress feedback
  useEffect(() => {
    let interval;
    if (isAiLoading) {
      setElapsedSeconds(0);
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isAiLoading]);

  // Live Diagram Studio preview effect
  useEffect(() => {
    if (!isDiagramModalOpen || !diagramModalPreviewRef.current || !diagramModalCode) return;
    let isMounted = true;
    import("mermaid")
      .then(({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "dark" });
        return mermaid.render(`studio-diagram-${Date.now()}`, diagramModalCode);
      })
      .then((res) => {
        if (isMounted && diagramModalPreviewRef.current) {
          diagramModalPreviewRef.current.innerHTML = res.svg;
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [diagramModalCode, isDiagramModalOpen]);

  useEffect(() => {
    if (!isVisualStudioOpen || visualKind === "table" || !visualPreviewRef.current) return;
    const preview = visualPreviewRef.current;
    preview.innerHTML = "";
    setVisualPreviewError("");
    if (!diagramModalCode.trim()) return;

    let isMounted = true;
    import("mermaid")
      .then(({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "dark" });
        return mermaid.render(`visual-studio-${Date.now()}`, sanitizeOrConvertMermaid(diagramModalCode));
      })
      .then((result) => {
        if (isMounted && visualPreviewRef.current) {
          visualPreviewRef.current.innerHTML = result.svg;
        }
      })
      .catch((error) => {
        if (isMounted) setVisualPreviewError(error.message || "Could not render this Mermaid diagram.");
      });

    return () => {
      isMounted = false;
    };
  }, [diagramModalCode, isVisualStudioOpen, visualKind]);

  // Insert text at cursor in editorText
  const insertTextAtCursor = (before, after = "") => {
    const textarea = editorTextareaRef.current;
    if (!textarea) {
      const updated = editorText + "\n\n" + before + after;
      setEditorText(updated);
      handleEditorChange({ target: { value: updated } });
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = editorText.substring(start, end);
    const replacement = before + (selected || "") + after;
    const newText = editorText.substring(0, start) + replacement + editorText.substring(end);
    setEditorText(newText);
    handleEditorChange({ target: { value: newText } });
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + replacement.length - after.length);
    }, 50);
  };

  const insertFormatting = (type) => {
    if (type === "bold") insertTextAtCursor("**", "**");
    else if (type === "italic") insertTextAtCursor("*", "*");
    else if (type === "h2") insertTextAtCursor(`\n\n${currentChapter}.1 `, "\n");
    else if (type === "h3") insertTextAtCursor(`\n\n${currentChapter}.1.1 `, "\n");
    else if (type === "bullet") insertTextAtCursor("\n- ", "\n");
    else if (type === "numbered") insertTextAtCursor("\n1. ", "\n");
    else if (type === "quote") insertTextAtCursor("\n> ", "\n");
  };

  const handleCleanDraftFormatting = () => {
    const cleaned = sanitizeAcademicDraft(editorText);
    setEditorText(cleaned);
    const updatedChapters = {
      ...project.chapters,
      [currentChapter]: {
        ...project.chapters[currentChapter],
        content: cleaned
      }
    };
    const updatedProject = { ...project, chapters: updatedChapters };
    setProject(updatedProject);
    setAiFeedback("✨ Draft cleaned! Removed markdown signs (**, ##, <br/>) and standardized academic formatting.");
  };

  const applyTablePreset = (presetName) => {
    if (presetName === "demographic") {
      setTableCaption(`Table ${currentChapter}.1: Demographic Distribution of Respondents`);
      setTableHeaders(["Variable", "Category", "Frequency", "Percentage (%)"]);
      setTableRowsData([["", "", "", ""]]);
    } else if (presetName === "evaluation") {
      setTableCaption(`Table ${currentChapter}.2: Comparative Model Performance Evaluation`);
      setTableHeaders(["Model / Approach", "Accuracy (%)", "Precision", "Recall", "F1-Score"]);
      setTableRowsData([["", "", "", "", ""]]);
    } else if (presetName === "specs") {
      setTableCaption(`Table ${currentChapter}.3: Hardware and Software System Specifications`);
      setTableHeaders(["Component", "Specification", "Purpose", "Status"]);
      setTableRowsData([["", "", "", ""]]);
    } else {
      setTableCaption(`Table ${currentChapter}.1: Custom Project Table`);
      setTableHeaders(["Column 1", "Column 2", "Column 3"]);
      setTableRowsData([["", "", ""]]);
    }
    setTableError("");
  };

  const getTableValidationError = () => {
    if (!tableCaption.trim()) return "Enter a table caption before inserting.";
    if (tableHeaders.length < 2 || tableHeaders.some((header) => !header.trim())) {
      return "Add at least two non-empty column headings.";
    }
    if (!tableRowsData.length || tableRowsData.some((row) =>
      !Array.isArray(row) || row.length !== tableHeaders.length ||
      tableHeaders.some((_, index) => !String(row[index] ?? "").trim())
    )) {
      return 'Fill every table cell with your project data, or enter "Not provided" where the value is not available.';
    }
    return "";
  };

  const handleInsertTableIntoEditor = () => {
    const validationError = getTableValidationError();
    if (validationError) {
      setTableError(validationError);
      return;
    }
    setTableError("");
    const headerLine = `| ${tableHeaders.join(" | ")} |`;
    const sepLine = `| ${tableHeaders.map(() => "---").join(" | ")} |`;
    const rowsLines = tableRowsData.map((row) => `| ${row.join(" | ")} |`).join("\n");
    const formattedTable = `\n\n${tableCaption.trim()}\n${headerLine}\n${sepLine}\n${rowsLines}\n\n`;

    insertTextAtCursor(formattedTable);
    setIsTableModalOpen(false);
  };

  const openDiagramStudioModal = (initialCode, initialCaption) => {
    setDiagramModalCaption(initialCaption || `Figure ${currentChapter}.1: Methodological Framework & Flowchart`);
    setDiagramModalCode(initialCode || diagramCode || getDefaultChapterFlowchart(currentChapter, project));
    setIsDiagramModalOpen(true);
  };

  const applyDiagramPreset = (presetName) => {
    if (presetName === "flowchart") {
      setDiagramModalCaption(`Figure ${currentChapter}.1: Research Methodology Flowchart`);
      setDiagramModalCode(`graph TD
  Start([Research Topic Selection]) --> Review[Literature & Theoretical Review]
  Review --> Design[Methodological Framework]
  Design --> Data[Empirical Data Collection]
  Data --> Analysis[Statistical & Model Analysis]
  Analysis --> Findings[Interpretation of Results]
  Findings --> End([Conclusion & Recommendations])`);
    } else if (presetName === "architecture") {
      setDiagramModalCaption(`Figure ${currentChapter}.2: Proposed System Architecture`);
      setDiagramModalCode(`graph TD
  Client[Student Web Client] --> API[Next.js Application Gateway]
  API --> Gemini[Google Gemini AI Engine]
  API --> Engine[DOCX Formatting Engine]
  API --> Store[(Manuscript Storage)]`);
    } else if (presetName === "framework") {
      setDiagramModalCaption(`Figure ${currentChapter}.1: Conceptual Framework`);
      setDiagramModalCode(`graph LR
  subgraph Independent_Variables[Independent Variables]
    IV1[Technological Infrastructure]
    IV2[User Training & Adoption]
    IV3[Institutional Support]
  end
  subgraph Dependent_Variable[Dependent Variable]
    DV[Project Research Quality]
  end
  Independent_Variables --> DV`);
    } else if (presetName === "sequence") {
      setDiagramModalCaption(`Figure ${currentChapter}.3: System Interaction Sequence`);
      setDiagramModalCode(`sequenceDiagram
  autonumber
  Student->>System: Upload Guideline & Sources
  System->>Gemini: Draft Structured Chapter Prose
  Gemini-->>System: Grounded Chapter Content
  System-->>Student: Reviewable Chapter Manuscript`);
    }
  };

  const handleInsertDiagramIntoEditor = () => {
    const cleanCode = sanitizeOrConvertMermaid(diagramModalCode.trim());
    const figureCaption = diagramModalCaption.trim();
    const formattedDiagram = `\n\n${figureCaption}\n\`\`\`mermaid\n${cleanCode}\n\`\`\`\n*${figureCaption}.*\n\n`;

    let updatedText = editorText;
    if (updatedText.includes("```mermaid")) {
      updatedText = updatedText.replace(/(?:(?:figure\s+\d+[^\n]*\n)?)```(?:mermaid)?\s*[\s\S]*?```(?:\s*\*figure\s+\d+[^\n]*\*)?/i, formattedDiagram.trim());
    } else {
      updatedText = updatedText + formattedDiagram;
    }

    setEditorText(updatedText);
    setDiagramCode(cleanCode);
    handleEditorChange({ target: { value: updatedText } });
    setIsDiagramModalOpen(false);
  };

  const openVisualStudio = (kind = "table") => {
    setVisualKind(kind);
    setVisualDescription("");
    setVisualSuppliedData("");
    setVisualNotes("");
    setVisualError("");
    setVisualPreviewError("");
    setVisualTargetChapter(String(currentChapter));
    setVisualInsertPosition("cursor");
    setVisualTargetHeading("");
    setTableCaption(`Table ${currentChapter}.1: Custom Project Table`);
    setDiagramModalCaption(`Figure ${currentChapter}.1: Project Diagram`);
    setIsVisualStudioOpen(true);
  };

  const handleGenerateVisual = async () => {
    if (!visualDescription.trim()) {
      setVisualError("Describe what the table or diagram should show.");
      return;
    }
    if (!allowAiProcessing) {
      setVisualError("Confirm that you want the visual description and supplied details sent to Gemini.");
      return;
    }

    setVisualGenerating(true);
    setVisualError("");
    try {
      const chapterNumber = Number(visualTargetChapter);
      const chapter = project.chapters[chapterNumber];
      if (!chapter) throw new Error("Choose a chapter in this project.");

      const response = await fetch("/api/generate-visual", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountUser?.isAdmin && customApiKey ? { "x-gemini-api-key": customApiKey } : {})
        },
        body: JSON.stringify({
          kind: visualKind,
          project: {
            title: project.title,
            department: project.department,
            institution: project.institution,
            citationStyle: project.citationStyle,
            topicPlan: project.topicPlan || null
          },
          chapter: { number: chapterNumber, title: chapter.title },
          description: visualDescription,
          suppliedData: visualSuppliedData,
          consent: allowAiProcessing
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not generate the visual.");

      setVisualNotes(result.notes || "");
      if (result.kind === "table") {
        setTableCaption(result.caption);
        setTableHeaders(result.headers);
        setTableRowsData(result.rows);
      } else {
        setDiagramModalCaption(result.caption);
        setDiagramModalCode(result.mermaid);
      }
    } catch (error) {
      setVisualError(error.message || "Could not generate the visual.");
    } finally {
      setVisualGenerating(false);
    }
  };

  const buildVisualBlock = () => {
    if (visualKind === "table") {
      const validationError = getTableValidationError();
      if (validationError) throw new Error(validationError);
      const cleanCell = (value) => String(value ?? "").replace(/\|/g, "/").replace(/\r?\n/g, " ").trim();
      const headerLine = `| ${tableHeaders.map(cleanCell).join(" | ")} |`;
      const separator = `| ${tableHeaders.map(() => "---").join(" | ")} |`;
      const rows = tableRowsData
        .map((row) => `| ${tableHeaders.map((_, index) => cleanCell(row[index])).join(" | ")} |`)
        .join("\n");
      return `${tableCaption.trim()}\n${headerLine}\n${separator}\n${rows}`;
    }

    const caption = diagramModalCaption.trim();
    const code = sanitizeOrConvertMermaid(diagramModalCode.trim());
    if (!code) throw new Error("Enter or generate a Mermaid diagram before inserting it.");
    return `${caption}\n\`\`\`mermaid\n${code}\n\`\`\`\n*${caption}.*`;
  };

  const handleInsertVisualIntoProject = () => {
    try {
      const targetNumber = Number(visualTargetChapter);
      const targetChapter = project.chapters[targetNumber];
      if (!targetChapter) throw new Error("Choose a chapter in this project.");
      if (visualInsertPosition === "cursor" && targetNumber !== currentChapter) {
        throw new Error("Choose the current chapter to insert at the editor cursor, or select a section or chapter end.");
      }
      const block = buildVisualBlock();

      if (visualInsertPosition === "cursor" && targetNumber === currentChapter) {
        insertTextAtCursor(`\n\n${block}\n\n`);
        setAiFeedback(`${visualKind === "table" ? "Table" : "Diagram"} inserted at the editor cursor in Chapter ${targetNumber}.`);
        setIsVisualStudioOpen(false);
        return;
      }

      let updatedContent = targetChapter.content || "";
      if (visualInsertPosition === "section") {
        if (!visualTargetHeading) throw new Error("Choose a section heading for insertion.");
        const lines = updatedContent.split("\n");
        const headingIndex = lines.findIndex((line) => line.trim() === visualTargetHeading);
        if (headingIndex < 0) throw new Error("That section heading is no longer in the selected chapter.");
        lines.splice(headingIndex + 1, 0, "", block, "");
        updatedContent = lines.join("\n");
      } else {
        updatedContent = `${updatedContent.trimEnd()}${updatedContent.trim() ? "\n\n" : ""}${block}\n`;
      }

      setProject({
        ...project,
        chapters: {
          ...project.chapters,
          [targetNumber]: { ...targetChapter, content: updatedContent }
        }
      });
      if (targetNumber === currentChapter) setEditorText(updatedContent);
      setAiFeedback(`${visualKind === "table" ? "Table" : "Diagram"} inserted in Chapter ${targetNumber}.`);
      setIsVisualStudioOpen(false);
    } catch (error) {
      setVisualError(error.message || "Could not insert the visual.");
    }
  };

  const handleDownloadVisual = () => {
    let content;
    let mimeType;
    let extension;

    if (visualKind === "table") {
      const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      content = [tableHeaders, ...tableRowsData].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
      mimeType = "text/csv;charset=utf-8";
      extension = "csv";
    } else {
      const svg = visualPreviewRef.current?.querySelector("svg");
      if (!svg) {
        setVisualError(visualPreviewError || "Wait for the diagram preview to render before downloading it.");
        return;
      }
      content = new XMLSerializer().serializeToString(svg);
      mimeType = "image/svg+xml;charset=utf-8";
      extension = "svg";
    }

    const safeTitle = (project.shortTitle || project.title || "project").replace(/[^a-z0-9]+/gi, "_");
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeTitle}_chapter_${visualTargetChapter}_${visualKind}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRegenerateChapterFlowchart = () => {
    const standardFlowchart = getDefaultChapterFlowchart(currentChapter, project);
    const chapterTitle = project.chapters[currentChapter]?.title?.replace(/^Chapter (?:One|Two|Three|Four|Five|\d+):?\s*/i, "") || "Conceptual Framework";
    const figureCaption = `Figure ${currentChapter}.1: ${chapterTitle} - Process Flowchart`;
    const formattedDiagram = `\n\n${figureCaption}\n\`\`\`mermaid\n${standardFlowchart}\n\`\`\`\n*${figureCaption}.*\n\n`;

    let updatedText = editorText;
    if (updatedText.includes("```mermaid")) {
      updatedText = updatedText.replace(/(?:(?:figure\s+\d+[^\n]*\n)?)```(?:mermaid)?\s*[\s\S]*?```(?:\s*\*figure\s+\d+[^\n]*\*)?/i, formattedDiagram.trim());
    } else {
      const lines = updatedText.split("\n");
      const insertIdx = Math.min(lines.length, Math.max(2, Math.floor(lines.length * 0.6)));
      lines.splice(insertIdx, 0, formattedDiagram);
      updatedText = lines.join("\n");
    }

    setEditorText(updatedText);
    setDiagramCode(standardFlowchart);
    handleEditorChange({ target: { value: updatedText } });
  };

  const handleDownloadDiagramSvg = () => {
    const svgEl = document.querySelector(".studio-flowchart-card svg, .mermaid-render-target svg, .diagram-preview svg");
    if (!svgEl) {
      alert("Flowchart SVG is not rendered yet.");
      return;
    }
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    const downloadLink = document.createElement("a");
    downloadLink.href = svgUrl;
    downloadLink.download = `Chapter_${currentChapter}_Flowchart.svg`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(svgUrl);
  };

  const handleSaveCustomKey = () => {
    const trimmed = customApiKey.trim();
    if (!trimmed) {
      setCustomKeyError("Please enter a valid API key.");
      return;
    }
    try {
      localStorage.setItem("projectpilot_custom_api_key", trimmed);
      fetch("/api/api-status", { headers: { "x-gemini-api-key": trimmed } })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.totalKeys) setKeysStatus(data);
        })
        .catch(() => {});
      setCustomKeyError("");
      setIsKeyModalOpen(false);
    } catch {
      setCustomKeyError("Could not save to local storage.");
    }
  };

  const handleClearCustomKey = () => {
    setCustomApiKey("");
    try {
      localStorage.removeItem("projectpilot_custom_api_key");
      fetch("/api/api-status")
        .then((res) => res.json())
        .then((data) => {
          if (data && data.totalKeys) setKeysStatus(data);
        })
        .catch(() => {});
    } catch {}
  };

  // Update editor text and extract diagram when current chapter changes
  useEffect(() => {
    setVisualPlan([]);
    setGeneratedImages({});
    setPendingSupervisorDraft(null);
    const chContent = project.chapters[currentChapter]?.content || "";
    setEditorText(chContent);

    // Extract diagram from active chapter content, or fallback to tailored template
    const extracted = extractDiagramFromContent(chContent);
    if (extracted && extracted.code) {
      setDiagramCode(extracted.code);
    } else {
      const template = getDefaultChapterFlowchart(currentChapter, project);
      setDiagramCode(template);
    }
  }, [currentChapter]);

  // When editorText changes, keep diagramCode synced if a diagram block exists
  useEffect(() => {
    const extracted = extractDiagramFromContent(editorText);
    if (extracted && extracted.code) {
      setDiagramCode(extracted.code);
    }
  }, [editorText]);

  useEffect(() => {
    if (!diagramCode || !diagramPreviewRef.current) return;
    let isMounted = true;
    import("mermaid").then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
      return mermaid.render(`project-diagram-${Date.now()}`, diagramCode);
    }).then((result) => {
      if (isMounted && diagramPreviewRef.current) diagramPreviewRef.current.innerHTML = result.svg;
    }).catch((error) => {
      if (isMounted) setAiFeedback(`Could not render the generated diagram: ${error.message}`);
    });
    return () => {
      isMounted = false;
    };
  }, [diagramCode]);

  // Handle live writing changes
  const handleEditorChange = (e) => {
    const val = e.target.value;
    setEditorText(val);
    setPendingSupervisorDraft(null);
    setSaveStatus("Saving changes...");

    const updatedChapters = {
      ...project.chapters,
      [currentChapter]: {
        ...project.chapters[currentChapter],
        content: val
      }
    };
    const updatedProject = { ...project, chapters: updatedChapters };
    setProject(updatedProject);
  };

  const downloadDiagram = () => {
    const svg = diagramPreviewRef.current?.querySelector("svg");
    if (!svg) {
      setAiFeedback("The diagram preview is not ready to download yet.");
      return;
    }
    const url = URL.createObjectURL(new Blob([svg.outerHTML], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `chapter-${currentChapter}-diagram.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Word count & Reading time calculation
  const wordCount = countChapterWords(`${project.chapters[currentChapter]?.title || ""}\n${editorText}`);
  const readTime = Math.ceil(wordCount / 200);

  // Total project word count & 70+ Page Goal Estimator
  // Standard academic formatting: 12pt Times New Roman, 1.5 line spacing ~280 words per page.
  // Standard university preliminary pages (Title, Declaration, Certification, Dedication, Acknowledgements, Abstract, TOC, Lists): ~10 pages
  const totalWords = Object.values(project.chapters).reduce((acc, ch) => {
    return acc + countChapterWords(`${ch.title || ""}\n${ch.content || ""}`);
  }, 0);
  const estimatedChapterPages = Math.round(totalWords / 280);
  const estimatedPrelimPages = totalWords > 0 ? 10 : 0;
  const estimatedTotalPages = estimatedChapterPages + estimatedPrelimPages;
  const pageTarget = 70;
  const pageProgressPercent = Math.min(100, Math.round((estimatedTotalPages / pageTarget) * 100));
  const methodologySampling = { ...DEFAULT_SAMPLING_PLAN, ...(project.methodologySampling || {}) };
  const samplingEstimate = calculateSamplingPlan(methodologySampling);

  // Overall project completion %
  const chaptersMeetingMinimum = Object.values(project.chapters).filter(
    (chapter) => countChapterWords(`${chapter.title || ""}\n${chapter.content || ""}`) >= 600
  ).length;
  const overallProgress = Math.round(
    (chaptersMeetingMinimum / Object.keys(project.chapters).length) * 100
  );

  const currentChapterFeedback = project.chapters[currentChapter]?.supervisorFeedback || { text: "", images: [] };
  const currentFeedbackImages = Array.isArray(currentChapterFeedback.images) ? currentChapterFeedback.images : [];
  const hasUnresolvedSupervisorNotes = (project.supervisorNotes || []).some(
    (note) => !note.resolved && note.chapter === currentChapter
  );
  const hasUnappliedSupervisorFeedback = !currentChapterFeedback.applied &&
    (Boolean(currentChapterFeedback.text?.trim()) || currentFeedbackImages.length > 0);

  const updateSupervisorFeedback = (updates) => {
    const currentFeedback = project.chapters[currentChapter]?.supervisorFeedback || { text: "", images: [] };
    const updatedProject = {
      ...project,
      chapters: {
        ...project.chapters,
        [currentChapter]: {
          ...project.chapters[currentChapter],
          supervisorFeedback: { ...currentFeedback, ...updates, applied: false }
        }
      }
    };
    setProject(updatedProject);
  };

  const handleSupervisorImageFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const acceptedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
    const existingImages = currentFeedbackImages;
    const existingBytes = existingImages.reduce((total, image) => total + Math.ceil((image.data?.length || 0) * 0.75), 0);
    if (existingImages.length + files.length > 3) {
      setSupervisorFeedbackError("Attach up to 3 feedback images per chapter.");
      return;
    }

    if (files.some((file) => !acceptedTypes.has(file.type))) {
      setSupervisorFeedbackError("Use PNG, JPEG, or WebP images for supervisor feedback.");
      return;
    }
    if (files.some((file) => file.size > 750 * 1024) ||
      existingBytes + files.reduce((total, file) => total + file.size, 0) > 1.5 * 1024 * 1024) {
      setSupervisorFeedbackError("Feedback images must be 750 KB or smaller each and 1.5 MB total.");
      return;
    }

    try {
      const newImages = await Promise.all(files.map((file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name || "Supervisor feedback image", data: reader.result });
        reader.onerror = () => reject(new Error(`Could not read ${file.name || "the selected image"}.`));
        reader.readAsDataURL(file);
      })));
      updateSupervisorFeedback({ images: [...existingImages, ...newImages] });
      setSupervisorFeedbackError("");
    } catch (error) {
      setSupervisorFeedbackError(error.message || "Could not read the selected feedback image.");
    }
  };

  const handleSupervisorFeedbackPaste = (event) => {
    const imageFiles = Array.from(event.clipboardData?.items || [])
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (imageFiles.length) {
      event.preventDefault();
      handleSupervisorImageFiles(imageFiles);
    }
  };

  // AI Assistant Actions
  const runAiAssist = async (actionType) => {
    if (actionType !== "generate" && actionType !== "expand" && actionType !== "refine" && actionType !== "supervisor-rewrite") {
      setAiFeedback("Choose full chapter writing, deep expansion, custom refinement, or rewrite with supervisor feedback.");
      return;
    }
    if ((!projectContext?.guideline && projectContext?.guidelineProvided !== false) || !projectContext?.sources?.length) {
      setAiFeedback("Upload your department guideline and at least one project source document before writing a chapter.");
      return;
    }
    if (!allowAiProcessing) {
      setAiFeedback("Please confirm that you want your uploaded documents sent to Gemini for chapter writing.");
      return;
    }
    if (actionType === "supervisor-rewrite" && !editorText.trim()) {
      setAiFeedback("Add a chapter draft before asking Gemini to revise it with supervisor feedback.");
      return;
    }
    if (
      actionType === "supervisor-rewrite" &&
      !hasUnappliedSupervisorFeedback &&
      !hasUnresolvedSupervisorNotes
    ) {
      setAiFeedback("Add supervisor comments or images for this chapter before requesting a revision.");
      return;
    }

    if (chapterBusy.current || isAiLoading) return;
    if (!navigator.onLine) {
      setAiFeedback("Reconnect before requesting a chapter.");
      return;
    }
    chapterBusy.current = true;
    setIsAiLoading(true);
    setAiFeedback("");
    try {
      const activeSupervisorNotes = actionType === "supervisor-rewrite"
        ? (project.supervisorNotes || []).filter((note) => !note.resolved && note.chapter === currentChapter)
        : [];
      const writtenSupervisorFeedbackItems = actionType === "supervisor-rewrite"
        ? [
            ...(hasUnappliedSupervisorFeedback
              ? (currentChapterFeedback.text || "")
                  .split(/\n+/)
                  .map((text) => text.trim())
                  .filter(Boolean)
                  .map((text, index) => ({ id: `comment-${index + 1}`, text }))
              : []),
            ...activeSupervisorNotes.map((note) => ({ id: String(note.id), text: note.text }))
          ]
        : [];
      const supervisorFeedbackImages = actionType === "supervisor-rewrite" && hasUnappliedSupervisorFeedback
        ? currentFeedbackImages.map((image, index) => ({
            id: `image-${index + 1}`,
            name: image.name,
            data: image.data
          }))
        : [];
      const response = await fetch("/api/generate-chapter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountUser?.isAdmin && customApiKey ? { "x-gemini-api-key": customApiKey } : {})
        },
        body: JSON.stringify({
          mode: actionType,
          project: {
            title: project.title,
            institution: project.institution,
            department: project.department,
            degree: project.degree,
            citationStyle: project.citationStyle
          },
          chapter: {
            number: currentChapter,
            title: project.chapters[currentChapter]?.title,
            sections: project.chapters[currentChapter]?.subsections || [],
            totalChapters: Object.keys(project.chapters).length
          },
          projectType: project.projectType || "empirical",
          references: approvedReferences.map((reference) => ({
            citation: formatReference(reference, project.citationStyle),
            abstract: reference.abstract
          })),
          findings: project.findings || "",
          samplingPlan: samplingEstimate,
          guideline: projectContext.guideline || "No guideline supplied. Follow the structure of the uploaded previous chapters.",
          sources: projectContext.sources,
          previousChapters: Object.entries(project.chapters || {})
            .filter(([chapterNumber, previousChapter]) =>
              Number(chapterNumber) < currentChapter && previousChapter.content?.trim()
            )
            .map(([chapterNumber, previousChapter]) => ({
              number: Number(chapterNumber),
              title: previousChapter.title || `Chapter ${chapterNumber}`,
              content: previousChapter.content
            })),
          draft: actionType === "generate" ? "" : editorText,
          feedback: actionType === "refine" ? refinementRequest : (actionType === "expand" ? "Deepen literature, add multi-paragraph academic depth, analytical tables, and theoretical foundations to expand page count." : ""),
          supervisorFeedback: actionType === "supervisor-rewrite"
            ? {
                text: hasUnappliedSupervisorFeedback ? currentChapterFeedback.text || "" : "",
                items: writtenSupervisorFeedbackItems,
                images: supervisorFeedbackImages
              }
            : null,
          supervisorCorrections: actionType === "supervisor-rewrite"
            ? activeSupervisorNotes
                .map((note) => ({ chapter: note.chapter, id: note.id, text: note.text }))
            : [],
          consent: allowAiProcessing
        })
      });
      const responseText = await response.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch {
        if (response.status === 413) {
          throw new Error("This chapter request is too large. Remove some attached feedback images or shorten the current draft, then try again.");
        }
        if (response.status === 504 || response.status === 408) {
          throw new Error("Chapter writing took too long to respond. Please try again.");
        }
        throw new Error(`The chapter service returned an unexpected response (HTTP ${response.status}). Please try again. If it keeps happening, contact the site administrator.`);
      }
      if (response.status === 422 && result.partialDraft && currentDraft.current.project === project &&
          window.confirm("This draft is too short to replace your chapter. Download the incomplete draft for review?")) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([result.partialDraft], { type: "text/plain" }));
        link.download = "chapter-" + currentChapter + "-incomplete.txt";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
      if (!response.ok) throw new Error(result.error || "Chapter generation failed.");
      
      if (currentDraft.current.project !== project || currentDraft.current.currentChapter !== currentChapter) {
        setAiFeedback("Your project changed during generation. Your latest edits were preserved. Retry when ready.");
        return;
      }
      let finalDraftContent = sanitizeAcademicDraft(result.content);
      let cleanDiagram = sanitizeOrConvertMermaid(result.diagram || "");

      if (!cleanDiagram || cleanDiagram.length < 20) {
        cleanDiagram = getDefaultChapterFlowchart(currentChapter, project);
      }

      // Auto-insert diagram directly into the draft if not already in the text
      if (!finalDraftContent.includes("```mermaid")) {
        const chapterNum = currentChapter;
        const chapterTitle = project.chapters[currentChapter]?.title?.replace(/^Chapter (?:One|Two|Three|Four|Five|\d+):?\s*/i, "") || "Conceptual Framework";
        const figureLabel = `Figure ${chapterNum}.1: ${chapterTitle} - Process Flowchart`;
        finalDraftContent = `${finalDraftContent.trim()}\n\n${figureLabel}\n\`\`\`mermaid\n${cleanDiagram}\n\`\`\`\n*${figureLabel}.*\n`;
      }
      finalDraftContent = sanitizeAcademicDraft(finalDraftContent);

      const generatedWordCount = countChapterWords(`${project.chapters[currentChapter]?.title || ""}\n${finalDraftContent}`);
      const minimumGeneratedWords = actionType === "supervisor-rewrite" ? 100 : 500;
      if (generatedWordCount < minimumGeneratedWords) {
        throw new Error(`The generated chapter contains ${generatedWordCount} words; at least ${minimumGeneratedWords} words are required. Please try again or provide more source details.`);
      }
      const review = reviewDraft(finalDraftContent, [projectContext.sources, approvedReferences, project.findings], currentChapter, project.projectType !== "non-empirical");
      if (review.length && !window.confirm("Review before using this draft\n\n" + review.join("\n") + "\n\nContinue with this draft for manual review?")) {
        setAiFeedback("Draft skipped. Your chapter is unchanged.");
        return;
      }
      if (actionType === "supervisor-rewrite") {
        setPendingSupervisorDraft({
          chapter: currentChapter,
          content: finalDraftContent,
          diagram: cleanDiagram,
          visuals: result.visuals || [],
          feedbackBreakdown: result.feedbackBreakdown || [],
          wordCount: generatedWordCount
        });
        setAiFeedback(`Chapter ${currentChapter} has been revised from the supervisor feedback. Review the preview below; your current chapter has not been changed.`);
        return;
      }
      setEditorText(finalDraftContent);
      setVisualPlan(result.visuals || []);
      setDiagramCode(cleanDiagram);
      const updatedProject = {
        ...project,
        chapters: {
          ...project.chapters,
          [currentChapter]: {
            ...project.chapters[currentChapter],
            content: finalDraftContent,
            aiDraftSaved: true,
            progress: Math.max(project.chapters[currentChapter]?.progress || 0, Math.min(100, Math.round((generatedWordCount / 1800) * 100)))
          }
        }
      };

      setProject(updatedProject);
      const generatedPages = Math.max(1, Math.round(generatedWordCount / 280));
      const newTotalWords = Object.entries(updatedProject.chapters).reduce((acc, [cNum, ch]) => {
        return acc + countChapterWords(`${ch.title || ""}\n${ch.content || ""}`);
      }, 0);
      const newTotalPages = Math.round(newTotalWords / 280) + 10;
      setAiFeedback(
        `🎉 Chapter ${currentChapter} written in full (${generatedWordCount.toLocaleString()} words, ~${generatedPages} pages)! Current manuscript length: ~${newTotalPages} / 70+ page target.`
      );
      if (actionType === "refine") setRefinementRequest("");
    } catch (error) {
      setAiFeedback(error.message || "Chapter generation failed. Check your connection and AI configuration.");
    } finally {
      chapterBusy.current = false;
      setIsAiLoading(false);
    }
  };

  const applySupervisorDraft = () => {
    if (!pendingSupervisorDraft || pendingSupervisorDraft.chapter !== currentChapter) return;

    const chapter = project.chapters[currentChapter];
    const allFeedbackAddressed = pendingSupervisorDraft.feedbackBreakdown.every((item) => item.status === "addressed");
    const revisionDate = new Date().toLocaleDateString();
    const updatedProject = {
      ...project,
      chapters: {
        ...project.chapters,
        [currentChapter]: {
          ...chapter,
          content: pendingSupervisorDraft.content,
          progress: Math.max(chapter?.progress || 0, Math.min(100, Math.round((pendingSupervisorDraft.wordCount / 1800) * 100))),
          supervisorFeedback: {
            ...(chapter?.supervisorFeedback || { text: "", images: [] }),
            applied: allFeedbackAddressed
          },
          supervisorRevision: {
            date: revisionDate,
            feedbackBreakdown: pendingSupervisorDraft.feedbackBreakdown
          }
        }
      },
      supervisorNotes: (project.supervisorNotes || []).map((note) =>
        !note.resolved && note.chapter === currentChapter &&
        pendingSupervisorDraft.feedbackBreakdown.some(
          (item) => item.sourceId === String(note.id) && item.status === "addressed"
        )
          ? { ...note, resolved: true, resolvedDate: revisionDate }
          : note
      )
    };

    setEditorText(pendingSupervisorDraft.content);
    setVisualPlan(pendingSupervisorDraft.visuals);
    setDiagramCode(pendingSupervisorDraft.diagram);
    setProject(updatedProject);
    setAiFeedback(allFeedbackAddressed
      ? `Chapter ${currentChapter} revision applied (${pendingSupervisorDraft.wordCount.toLocaleString()} words). All listed supervisor feedback was marked addressed.`
      : `Chapter ${currentChapter} revision applied (${pendingSupervisorDraft.wordCount.toLocaleString()} words). Feedback marked partial or needing clarification remains open.`);
    setPendingSupervisorDraft(null);
  };

  const persistProject = (updatedProject) => {
    setProject(updatedProject);
  };

  const buildOutlineFromGuideline = async () => {
    if (!projectContext?.guideline) {
      setAiFeedback("Upload a department guideline by starting a new project first.");
      return;
    }
    if (!allowAiProcessing) {
      setAiFeedback("Please confirm that you want your guideline sent to Gemini before building the outline.");
      return;
    }
    setIsOutlineLoading(true);
    setAiFeedback("");
    try {
      const response = await fetch("/api/generate-outline", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountUser?.isAdmin && customApiKey ? { "x-gemini-api-key": customApiKey } : {})
        },
        body: JSON.stringify({
          guideline: projectContext.guideline,
          project: { title: project.title, department: project.department, degree: project.degree },
          consent: allowAiProcessing
        })
      });
      const outline = await response.json();
      if (!response.ok) throw new Error(outline.error || "Outline extraction failed.");

      const existing = project.chapters;
      const dropped = Object.keys(existing).filter(
        (number) => Number(number) > outline.chapters.length && existing[number].content?.trim()
      );
      if (dropped.length > 0 && !window.confirm(`The guideline has ${outline.chapters.length} chapters. Existing text in chapter(s) ${dropped.join(", ")} will be removed. Continue?`)) {
        return;
      }

      const chapters = Object.fromEntries(
        outline.chapters.map((chapter, index) => [
          index + 1,
          {
            title: chapter.title,
            subsections: chapter.sections,
            content: existing[index + 1]?.content || "",
            progress: existing[index + 1]?.progress || 0
          }
        ])
      );
      persistProject({
        ...project,
        chapters,
        projectType: outline.projectType,
        preliminaryPages: outline.preliminaryPages,
        endMatter: outline.endMatter,
        formatting: outline.formatting
      });
      setCurrentChapter(1);
      setAiFeedback(
        `Outline built from your guideline: ${outline.chapters.length} chapters (${outline.projectType} project). Review the section headings in the sidebar.`
      );
    } catch (error) {
      setAiFeedback(error.message || "Outline extraction failed.");
    } finally {
      setIsOutlineLoading(false);
    }
  };

  const setProjectType = (projectType) => persistProject({ ...project, projectType });

  const searchSources = async (event, crossref = false) => {
    event.preventDefault();
    setSourceSearchError("");
    setSourceResults([]);
    setIsSearchingSources(true);
    try {
      const response = await fetch(`/api/find-sources?q=${encodeURIComponent(sourceQuery)}${crossref ? "&index=crossref" : ""}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Source search failed.");
      setSourceResults(data.results);
      if (data.results.length === 0) setSourceSearchError("No matching scholarly works found. Try different keywords.");
    } catch (error) {
      setSourceSearchError(error.message);
    } finally {
      setIsSearchingSources(false);
    }
  };

  const suggestRelatedSources = async () => {
    const sourceNames = (projectContext?.sources || [])
      .map((source) => (typeof source.name === "string" ? source.name : "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim())
      .filter(Boolean);
    const searchTerms = [
      project.title,
      project.chapters[currentChapter]?.title,
      ...sourceNames
    ].filter(Boolean);
    const query = searchTerms.join(" ").slice(0, 200).trim();

    if (query.trim().length < 3) {
      setRelatedSourceError("Add a project title or upload source documents to get related suggestions.");
      return;
    }

    setRelatedSourceError("");
    setRelatedSourceResults([]);
    setIsSuggestingSources(true);
    try {
      const response = await fetch(`/api/find-sources?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Related document search failed.");
      setRelatedSourceResults(data.results);
      if (data.results.length === 0) {
        setRelatedSourceError("No matching scholarly works found. Try the manual search below.");
      }
    } catch (error) {
      setRelatedSourceError(error.message || "Related document search failed.");
    } finally {
      setIsSuggestingSources(false);
    }
  };

  const approvedReferences = project.references || [];
  const addReference = (work) => {
    if (approvedReferences.some((reference) => reference.doi === work.doi)) return;
    persistProject({ ...project, references: [...approvedReferences, work] });
  };
  const removeReference = (doi) =>
    persistProject({ ...project, references: approvedReferences.filter((reference) => reference.doi !== doi) });
  const setFindings = (findings) => persistProject({ ...project, findings });

  const generateImage = async (visual, index) => {
    if (!allowAiProcessing) {
      setAiFeedback("Confirm AI processing before generating a project image.");
      return;
    }
    setImageLoadingIndex(index);
    try {
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountUser?.isAdmin && customApiKey ? { "x-gemini-api-key": customApiKey } : {})
        },
        body: JSON.stringify({
          prompt: visual.imagePrompt,
          projectId: project.id,
          chapterNumber: currentChapter,
          consent: allowAiProcessing
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Image generation failed.");
      setGeneratedImages((current) => ({ ...current, [index]: result.image }));
    } catch (error) {
      setAiFeedback(error.message || "Image generation failed. Check the AI configuration and try again.");
    } finally {
      setImageLoadingIndex(null);
    }
  };

  const setFrontMatter = (key, value) =>
    persistProject({ ...project, frontMatter: { ...(project.frontMatter || {}), [key]: value } });

  const generateAbstract = async () => {
    if (!allowAiProcessing) {
      setAiFeedback("Please confirm that you want your chapters sent to Gemini before generating the abstract.");
      return;
    }
    const chapters = Object.values(project.chapters).filter((chapter) => chapter.content?.trim());
    if (chapters.length === 0) {
      setAiFeedback("Write your chapters first; the abstract summarises them.");
      return;
    }
    setIsAbstractLoading(true);
    setAiFeedback("");
    try {
      const response = await fetch("/api/generate-abstract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountUser?.isAdmin && customApiKey ? { "x-gemini-api-key": customApiKey } : {})
        },
        body: JSON.stringify({
          project: { title: project.title, projectType: project.projectType },
          chapters: chapters.map((chapter) => ({ title: chapter.title, content: chapter.content })),
          consent: allowAiProcessing
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Abstract generation failed.");
      setFrontMatter("abstract", result.abstract);
      setAiFeedback("Abstract drafted from your chapters. Review and edit it before submission.");
    } catch (error) {
      setAiFeedback(error.message || "Abstract generation failed.");
    } finally {
      setIsAbstractLoading(false);
    }
  };

  const checkExportReady = (maxChapter = null, options = {}) => {
    if (!project.id) {
      setActiveView("dashboard");
      return false;
    }
    const preliminaryOnly = options.preliminaryOnly === true;
    const isProposal = Boolean(maxChapter && maxChapter <= 3);
    const targetChapters = preliminaryOnly
      ? []
      : Object.entries(project.chapters)
          .filter(([num]) => (maxChapter ? Number(num) <= maxChapter : true));

    const chaptersBelowMinimum = targetChapters
      .filter(([, chapter]) => countChapterWords(`${chapter.title || ""}\n${chapter.content || ""}`) < 400)
      .map(([number]) => Number(number));

    if (chaptersBelowMinimum.length > 0) {
      setCurrentChapter(chaptersBelowMinimum[0]);
      setActiveView("studio");
      if (isProposal) {
        setAiFeedback(
          `To export your Chapters 1 to ${maxChapter} Research Proposal, each of Chapters 1 to ${maxChapter} should have at least 400 words. Chapters below minimum: ${chaptersBelowMinimum.join(", ")}.`
        );
      } else {
        setAiFeedback(
          `Complete every chapter to at least 400 words before full export. Chapters below the minimum: ${chaptersBelowMinimum.join(", ")}.`
        );
      }
      return false;
    }

    const unresolved = targetChapters.reduce(
      (count, [, chapter]) => count + (chapter.content?.match(/\[(?:PROJECT DETAIL NEEDED|SOURCE NEEDED)[^\]]*\]/g)?.length || 0),
      0
    );
    const warnings = exportWarnings(project, maxChapter);
    const evidence = [projectContext?.sources, project.references, project.findings];
    for (const [number,chapter] of targetChapters) {
      for (const issue of reviewDraft(chapter.content, evidence, number, project.projectType !== "non-empirical")) {
        warnings.push("Chapter " + number + " - " + issue);
      }
    }
    if (!maxChapter && project.projectType !== "non-empirical" && !project.findings?.trim()) {
      warnings.push("No findings entered. Verify Chapter 4 against your actual data and Chapter 5 against your original objectives.");
    }
    if (unresolved > 0) {
      warnings.push(`${unresolved} placeholder(s) such as [PROJECT DETAIL NEEDED] or [SOURCE NEEDED] are still in Chapters 1 to ${maxChapter || 5}.`);
    }
    if (warnings.length > 0 && !window.confirm(`Before exporting:\n\n• ${warnings.join("\n• ")}\n\nExport anyway?`)) {
      return false;
    }
    return true;
  };

  const handleExportWord = async (maxChapter = null, options = {}) => {
    if (!checkExportReady(maxChapter, options)) return;
    const startedAt = performance.now();
    const preliminaryOnly = options.preliminaryOnly === true;
    const isProposal = Boolean(maxChapter && maxChapter <= 3);

    try {
      setAiFeedback(preliminaryOnly
        ? "Compiling Preliminary Pages (.docx)..."
        : isProposal
          ? "Compiling Chapters 1–3 Research Proposal (.docx)..."
          : "Compiling Full Manuscript (.docx)...");
      const { buildDocxBlob, manuscriptFileName } = await import("../lib/export-manuscript");
      const blob = await buildDocxBlob(project, { ...options, maxChapter });
      const url = URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");
      downloadLink.href = url;
      downloadLink.download = `${manuscriptFileName(project, maxChapter, options)}.docx`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      reportExperience("Word ready", performance.now()-startedAt);
      setAiFeedback(
        preliminaryOnly
          ? "✅ Preliminary Pages (.docx) downloaded successfully!"
          : isProposal
            ? "✅ Chapters 1 to 3 Research Proposal (.docx) downloaded successfully! Ready for supervisor review & defense."
            : "✅ Full Manuscript (.docx) downloaded successfully!"
      );
    } catch (error) {
      reportExperience("Word failed", performance.now()-startedAt);
      setAiFeedback(`Could not create the DOCX file: ${error.message}`);
    }
  };

  const handleExportPdf = async (maxChapter = null, options = {}) => {
    if (!checkExportReady(maxChapter, options)) return;
    const startedAt = performance.now();
    const preliminaryOnly = options.preliminaryOnly === true;
    const isProposal = Boolean(maxChapter && maxChapter <= 3);
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      reportExperience("PDF failed", performance.now()-startedAt);
      setAiFeedback("Allow pop-ups for this page, then choose Export PDF again.");
      return;
    }
    let html;
    try {
      const { buildPrintableHtml } = await import("../lib/export-manuscript");
      html = await buildPrintableHtml(project, { ...options, maxChapter });
    } catch (error) {
      reportExperience("PDF failed", performance.now()-startedAt);
      printWindow.close();
      setAiFeedback(error.message || "Could not prepare the PDF. Please try again.");
      return;
    }
    if (printWindow.closed) return;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.onload = async () => {
      await printWindow.document.fonts?.ready;
      if (!printWindow.closed) {
        printWindow.focus();
        reportExperience("PDF ready", performance.now()-startedAt);
        printWindow.print();
      }
    };
    printWindow.document.close();
    setAiFeedback(
      preliminaryOnly
        ? "📄 Preliminary Pages ready! Print dialog opened (choose 'Save as PDF')."
        : isProposal
          ? "📄 Chapters 1 to 3 Proposal ready! Print dialog opened (choose 'Save as PDF')."
          : "📚 Full Manuscript ready! Print dialog opened (choose 'Save as PDF')."
    );
  };

  // Create Project Flow
  const handleSourceFilesChange = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    if (selectedFiles.length > 3) {
      event.target.value = "";
      setSourceFiles([]);
      setFormError("Choose no more than 3 project-related documents. Your department guideline is separate.");
      return;
    }
    setFormError("");
    setSourceFiles(selectedFiles);
  };

  const handleChapterFileChange = (chapterIndex, event) => {
    const selectedFile = event.target.files?.[0] || null;
    setChapterFiles((currentFiles) =>
      currentFiles.map((file, index) => index === chapterIndex ? selectedFile : file)
    );
    setFormError("");
  };

  const openTopics = () => {
    setProjectSetupMode("new");
    setFormError("");
    setTopicOnly(true);
    setIsNewProjectModalOpen(true);
    setTopicsAfterAuth(false);
  };

  const startTopics = () => {
    if (accountUser) return openTopics();
    setTopicsAfterAuth(true);
    setAccountError("");
    setAccountNotice("");
    setAccountMode("sign-up");
    setIsAccountModalOpen(true);
  };

  const resetTopicSuggestions = () => {
    topicRequest.current++;
    setTopicIdeasLoading(false);
    if (selectedTopicIdea && newTitle === selectedTopicIdea.title) setNewTitle("");
    setTopicIdeas([]);
    setSelectedTopicIdea(null);
    setTopicAssistError("");
  };

  const generateTopicIdeas = async () => {
    setTopicAssistError("");
    if (!accountUser) {
      setTopicAssistError("Sign in or create an account before requesting AI topic suggestions.");
      return;
    }
    if (!newDept.trim()) return setTopicAssistError("Enter your department first.");
    if (!topicConsent) {
      setTopicAssistError("Confirm that you want your department, institution, and research interest sent to the AI service for topic suggestions.");
      return;
    }
    if (newTopicInterest.trim().length < 8) {
      setTopicAssistError("Describe your research interest in at least 8 characters.");
      return;
    }

    const requestId = ++topicRequest.current;
    setTopicIdeasLoading(true);
    setTopicIdeas([]);
    try {
      const response = await fetch("/api/generate-topics", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountUser?.isAdmin && customApiKey ? { "x-gemini-api-key": customApiKey } : {})
        },
        body: JSON.stringify({
          consent: topicConsent,
          degree: newDegree,
          department: newDept,
          institution: newInstitution,
          interest: newTopicInterest
        })
      });
      const responseText = await response.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(`Topic suggestions could not be read (HTTP ${response.status}). Try again.`);
      }
      if (topicRequest.current !== requestId) return;
      if (response.status === 401) {
        setTopicsAfterAuth(topicOnly);
        setAccountMode("sign-in");
        setIsAccountModalOpen(true);
        setTopicAssistError("Sign in again, then request your ideas.");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Could not generate topic suggestions.");
      setTopicIdeas(result.suggestions || []);
    } catch (error) {
      if (topicRequest.current === requestId) setTopicAssistError(error.message || "Could not generate topic suggestions. Check your connection and try again.");
    } finally {
      if (topicRequest.current === requestId) setTopicIdeasLoading(false);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setFormError("");
    const continuingProject = projectSetupMode === "continue";
    if (!accountUser) {
      setAccountMode("sign-in");
      setIsAccountModalOpen(true);
      setFormError("Sign in to upload your documents, then submit this form again.");
      return;
    }
    if (!accountReady) {
      setFormError("Your projects have not loaded. Reload before creating a project.");
      return;
    }
    if (!newTitle.trim()) {
      setFormError("Enter your working project topic or title.");
      return;
    }
    if (!continuingProject) {
      const missingDetails = [
        ["degree level and program", newDegree],
        ["academic department", newDept],
        ["university or institution", newInstitution],
        ["student name", newStudentName],
        ["matric number", newMatricNumber],
        ["faculty", newFaculty],
        ["target submission date", newTargetDate],
        ["chapter structure", newStructure],
        ["citation and formatting style", newCitation]
      ].filter(([, value]) => !String(value).trim());

      if (missingDetails.length > 0) {
        setFormError(`Complete these required fields: ${missingDetails.map(([label]) => label).join(", ")}.`);
        return;
      }
    }
    if (continuingProject && chapterFiles.some((file) => !file)) {
      setFormError("Upload one document for each of Chapters 1, 2, and 3.");
      return;
    }
    if ((!continuingProject && !guidelineFile) || sourceFiles.length === 0) {
      setFormError(continuingProject
        ? "Upload at least one document that supported the project."
        : "Upload your department guideline and at least one document about your project.");
      return;
    }

    for (const file of [guidelineFile, ...sourceFiles, ...(continuingProject ? chapterFiles : [])].filter(Boolean)) {
      if (!file.size || file.size > 4 * 1024 * 1024 || !/\.(pdf|docx|txt|md)$/i.test(file.name)) {
        setFormError(file.name + " must be a non-empty PDF, DOCX, TXT or MD file up to 4 MB.");
        return;
      }
    }
    setIsAiLoading(true);
    try {
      const fileIdentity = (file) => `${file.name}:${file.size}:${file.lastModified}`;
      const guidelineIdentity = guidelineFile ? fileIdentity(guidelineFile) : null;
      const appendedSources = new Set();
      const extractDocument = async (file, role) => {
        const documentForm = new FormData();
        documentForm.append("mode", "extract");
        documentForm.append("role", role);
        documentForm.append("document", file);
        const response = await fetch("/api/project-documents", { method: "POST", body: documentForm });
        if (response.status === 401) {
          setAccountMode("sign-in");
          setIsAccountModalOpen(true);
          throw new Error("Your session expired. Sign in and submit the form again.");
        }
        const responseText = await response.text();
        let result;
        try {
          result = JSON.parse(responseText);
        } catch {
          const detail = responseText.trim().slice(0, 200);
          const status = `Could not process ${file.name} (HTTP ${response.status}).`;
          throw new Error(detail ? `${status} ${detail}` : `${status} The server returned an empty or invalid response.`);
        }
        if (!response.ok) throw new Error(result.error || `Could not read ${file.name}.`);
        return result;
      };

      const guidelineResult = guidelineFile
        ? await extractDocument(guidelineFile, "guideline")
        : null;
      const sourceResults = [];
      for (const file of sourceFiles) {
        const identity = fileIdentity(file);
        if (appendedSources.has(identity)) continue;
        appendedSources.add(identity);
        const extractedSource = identity === guidelineIdentity && guidelineResult
          ? { name: file.name, content: guidelineResult.content }
          : await extractDocument(file, "source");
        sourceResults.push(extractedSource);
      }
      const chapterResults = [];
      for (const file of continuingProject ? chapterFiles : []) {
        const chapter = await extractDocument(file, "chapter");
        chapterResults.push(chapter);
      }
      const extracted = {
        guideline: guidelineResult?.content || "",
        guidelineName: guidelineResult?.name || "Structure inferred from Chapters 1-3",
        guidelineProvided: Boolean(guidelineResult),
        sources: shortenSourcesCombined(sourceResults),
        previousChapters: shortenSourcesCombined(chapterResults, 180000).map((chapter, index) => ({ number: index + 1, ...chapter }))
      };

      const projectContext = {
        guideline: extracted.guideline,
        guidelineName: extracted.guidelineName,
        guidelineProvided: extracted.guidelineProvided,
        sources: extracted.sources
      };
      const chapters = buildChapters(newStructure);
      if (continuingProject) {
        extracted.previousChapters.forEach((previousChapter) => {
          const chapter = chapters[previousChapter.number];
          if (!chapter) return;
          const wordCount = countChapterWords(`${chapter.title}\n${previousChapter.content}`);
          chapters[previousChapter.number] = {
            ...chapter,
            content: sanitizeAcademicDraft(previousChapter.content),
            progress: Math.min(100, Math.round((wordCount / 1800) * 100))
          };
        });
      }
      const newPrj = {
        ...EMPTY_PROJECT,
        id: "prj_" + Date.now(),
        title: newTitle.trim(),
        shortTitle: newTitle.trim().slice(0, 45),
        topicPlan: !continuingProject && selectedTopicIdea ? {
          ...selectedTopicIdea,
          reviewedByStudent: false,
          supervisorApproval: "not_confirmed"
        } : null,
        studentName: newStudentName.trim(),
        matricNumber: newMatricNumber.trim(),
        faculty: newFaculty.trim(),
        supervisor: newSupervisor.trim(),
        targetDate: newTargetDate,
        supervisorNotes: [],
        department: newDept,
        degree: newDegree,
        institution: newInstitution,
        citationStyle: newCitation,
        projectContext,
        chapters
      };

      if (accountReady && project.id && dirty.current) await persist(project);
      if (!accountUser && project.id && !window.confirm("Starting a new project replaces the guest draft on this device. Continue?")) return;
      setProject(newPrj);
      setProjectContext(projectContext);
      setRelatedSourceResults([]);
      setRelatedSourceError("");
      const nextChapter = continuingProject ? 4 : 1;
      setCurrentChapter(nextChapter);
      setEditorText(chapters[nextChapter]?.content || "");
      setAiFeedback(continuingProject
        ? "Chapters 1-3 imported. Review the project outline, then continue with Chapter 4."
        : "");
      setIsNewProjectModalOpen(false);
      setTopicIdeas([]);
      setSelectedTopicIdea(null);
      setTopicConsent(false);
      setActiveView("studio");
      setAllowAiProcessing(false);
      setGuidelineFile(null);
      setSourceFiles([]);
      setChapterFiles([null, null, null]);
      setProjectSetupMode("new");
    } catch (error) {
      setFormError(error.message || "Project setup failed.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const navigateToLandingSection = (sectionId) => {
    setActiveView("landing");
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  };

  return (
    <div suppressHydrationWarning style={{ minHeight: "100svh", display: "flex", flexDirection: "column" }}>
      {/* ========================================================
          NAVIGATION BAR
         ======================================================== */}
      <header className="navbar">
        <div className="container nav-inner">
          <button type="button" className="logo-brand" style={{ background: "none", border: 0, padding: 0, fontFamily: "inherit" }} onClick={() => setActiveView("landing")}>
            <div className="logo-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path>
                <path d="M6 6h10"></path>
                <path d="M6 10h10"></path>
                <path d="M6 14h6"></path>
                <circle cx="18" cy="18" r="3" fill="#6366f1"></circle>
              </svg>
            </div>
            <span>
              Project<span style={{ color: "var(--violet-400)" }}>Pilot</span>
            </span>
          </button>

          <nav aria-label="Main navigation">
            <ul className="nav-links">
              <li>
                <button
                  className={`nav-link ${activeView === "landing" ? "active" : ""}`}
                  onClick={() => { setActiveView("landing"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                >
                  Home
                </button>
              </li>
              <li>
                <button className="nav-link" onClick={() => navigateToLandingSection("features")}>
                  Features
                </button>
              </li>
              <li>
                <button className="nav-link" onClick={() => navigateToLandingSection("how-it-works")}>
                  How It Works
                </button>
              </li>
              <li>
                <button className="nav-link" onClick={() => navigateToLandingSection("academic-integrity")}>
                  Integrity
                </button>
              </li>
              <li><a className="nav-link" href="/pricing">Pricing</a></li>
            </ul>
          </nav>

          <div className="nav-actions">
            <button type="button" className="beta-trigger" onClick={() => setBetaOpen(true)}
              aria-label="Share feedback" title="Share feedback">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4v-5a3 3 0 0 1-1-2V5a2 2 0 0 1 2-2Z"/>
                <path d="M7 9h10M7 13h6"/>
              </svg>
              <span>Give feedback</span>
            </button>
            {accountUser?.isAdmin && (
            <button
              className="btn btn-secondary btn-sm nav-key-status"
              onClick={() => setIsKeyModalOpen(true)}
              title="API Keys Pool & Auto-Failover"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <span>🔑</span>
              <span>{keysStatus.totalKeys || 3} Keys</span>
              <span
                style={{
                  fontSize: "0.68rem",
                  padding: "1px 6px",
                  background: "rgba(52, 211, 153, 0.15)",
                  color: "var(--emerald-400)",
                  borderRadius: "10px",
                  border: "1px solid rgba(52, 211, 153, 0.3)"
                }}
              >
                Auto-Failover
              </span>
            </button>
            )}
            <button
              className="btn btn-primary btn-sm nav-new-project"
              onClick={() => setIsNewProjectModalOpen(true)}
            >
              <span>+ New project</span>
            </button>
            <div className="nav-account-menu" ref={accountMenuRef}>
              <button
                className="account-menu-trigger"
                type="button"
                aria-label={accountUser ? `Account menu for ${accountUser.name || accountUser.email}` : "Open account menu"}
                aria-haspopup="menu"
                aria-expanded={isAccountMenuOpen}
                onClick={() => setIsAccountMenuOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
                </svg>
              </button>
              {isAccountMenuOpen && (
                <div className="account-menu-dropdown" role="menu">
                  {accountUser ? (
                    <>
                      <div className="account-menu-identity">
                        <strong>{accountUser.name || "Your account"}</strong>
                        <span>{accountUser.email}</span>
                      </div>
                      <button type="button" role="menuitem" onClick={() => { setIsAccountMenuOpen(false); setActiveView("dashboard"); }}>
                        Student dashboard
                      </button>
                      <button type="button" role="menuitem" onClick={() => { setIsAccountMenuOpen(false); setActiveView("studio"); }}>
                        Chapter studio
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileName(accountUser.name || "");
                          setProfileError("");
                          setIsAccountMenuOpen(false);
                          setIsProfileModalOpen(true);
                        }}
                      >
                        Edit profile
                      </button>
                      <button type="button" role="menuitem" onClick={handleAccountSignOut} disabled={accountBusy}>
                        {accountBusy ? "Signing out…" : "Sign out"}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMode("sign-in");
                          setAccountError("");
                          setAccountNotice("");
                          setIsAccountMenuOpen(false);
                          setIsAccountModalOpen(true);
                        }}
                      >
                        Sign in
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMode("sign-up");
                          setAccountError("");
                          setAccountNotice("");
                          setIsAccountMenuOpen(false);
                          setIsAccountModalOpen(true);
                        }}
                      >
                        Create account
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ========================================================
          VIEW 1: LANDING PAGE
         ======================================================== */}
      {activeView === "landing" && (
        <Landing startTopics={startTopics}
          setIsNewProjectModalOpen={setIsNewProjectModalOpen}
          navigateToLandingSection={navigateToLandingSection}
          setActiveView={setActiveView}
          handleExportWord={handleExportWord}
        />
      )}

      {/* ========================================================
          VIEW 2: STUDENT DASHBOARD
         ======================================================== */}
      {activeView === "dashboard" && (
        <Dashboard startTopics={startTopics}
          accountUser={accountUser}
          setIsNewProjectModalOpen={setIsNewProjectModalOpen}
          projectsError={projectsError}
          accountReady={accountReady}
          savedProjects={savedProjects}
          project={project}
          openSavedProject={openSavedProject}
          setActiveView={setActiveView}
          loadingProjectId={loadingProjectId}
          updateProjectCompletion={updateProjectCompletion}
          setAccountMode={setAccountMode}
          setAccountError={setAccountError}
          setAccountNotice={setAccountNotice}
          setIsAccountModalOpen={setIsAccountModalOpen}
          handleExportWord={handleExportWord}
          setIsExportModalOpen={setIsExportModalOpen}
          estimatedTotalPages={estimatedTotalPages}
          pageProgressPercent={pageProgressPercent}
          totalWords={totalWords}
          overallProgress={overallProgress}
          chaptersMeetingMinimum={chaptersMeetingMinimum}
          CONSISTENCY_REVIEW_ITEMS={CONSISTENCY_REVIEW_ITEMS}
          setCurrentChapter={setCurrentChapter}
          setProject={setProject}
          currentChapter={currentChapter}
          persistProject={persistProject}
        />
      )}

      {/* ========================================================
          VIEW 3: CHAPTER WRITING STUDIO WORKSPACE
         ======================================================== */}
      {activeView === "studio" && !project.id && (
        <main className="container academic-guide">
          <h1>Chapter Studio</h1>
          {accountUser && !accountReady ? (
            <p role="status">{projectsError || "Loading your saved projects..."}</p>
          ) : (
            <>
              <p>Start or import a project to save your chapter drafts.</p>
              <button className="btn btn-primary" onClick={() => setIsNewProjectModalOpen(true)}>New project</button>
            </>
          )}
        </main>
      )}
      {activeView === "studio" && project.id && (
        <Studio
          setActiveView={setActiveView}
          project={project}
          currentChapter={currentChapter}
          setCurrentChapter={setCurrentChapter}
          handleExportWord={handleExportWord}
          handleExportPdf={handleExportPdf}
          saveStatus={saveStatus}
          wordCount={wordCount}
          estimatedTotalPages={estimatedTotalPages}
          setIsExportModalOpen={setIsExportModalOpen}
          setSaveStatus={setSaveStatus}
          setProject={setProject}
          editorViewMode={editorViewMode}
          setEditorViewMode={setEditorViewMode}
          openVisualStudio={openVisualStudio}
          insertFormatting={insertFormatting}
          handleCleanDraftFormatting={handleCleanDraftFormatting}
          setPendingSupervisorDraft={setPendingSupervisorDraft}
          persistProject={persistProject}
          diagramCode={diagramCode}
          openDiagramStudioModal={openDiagramStudioModal}
          handleRegenerateChapterFlowchart={handleRegenerateChapterFlowchart}
          handleDownloadDiagramSvg={handleDownloadDiagramSvg}
          setIsFlowchartCardVisible={setIsFlowchartCardVisible}
          isFlowchartCardVisible={isFlowchartCardVisible}
          MermaidDiagram={MermaidDiagram}
          editorTextareaRef={editorTextareaRef}
          editorText={editorText}
          handleEditorChange={handleEditorChange}
          pageProgressPercent={pageProgressPercent}
          currentChapterFeedback={currentChapterFeedback}
          updateSupervisorFeedback={updateSupervisorFeedback}
          handleSupervisorFeedbackPaste={handleSupervisorFeedbackPaste}
          handleSupervisorImageFiles={handleSupervisorImageFiles}
          currentFeedbackImages={currentFeedbackImages}
          supervisorFeedbackError={supervisorFeedbackError}
          runAiAssist={runAiAssist}
          isAiLoading={isAiLoading}
          allowAiProcessing={allowAiProcessing}
          pendingSupervisorDraft={pendingSupervisorDraft}
          hasUnappliedSupervisorFeedback={hasUnappliedSupervisorFeedback}
          hasUnresolvedSupervisorNotes={hasUnresolvedSupervisorNotes}
          refinementRequest={refinementRequest}
          setRefinementRequest={setRefinementRequest}
          setProjectType={setProjectType}
          setFindings={setFindings}
          buildOutlineFromGuideline={buildOutlineFromGuideline}
          isOutlineLoading={isOutlineLoading}
          projectContext={projectContext}
          methodologySampling={methodologySampling}
          samplingEstimate={samplingEstimate}
          setFrontMatter={setFrontMatter}
          generateAbstract={generateAbstract}
          isAbstractLoading={isAbstractLoading}
          suggestRelatedSources={suggestRelatedSources}
          isSuggestingSources={isSuggestingSources}
          relatedSourceError={relatedSourceError}
          relatedSourceResults={relatedSourceResults}
          approvedReferences={approvedReferences}
          addReference={addReference}
          searchSources={searchSources}
          sourceQuery={sourceQuery}
          setSourceQuery={setSourceQuery}
          isSearchingSources={isSearchingSources}
          sourceSearchError={sourceSearchError}
          sourceResults={sourceResults}
          removeReference={removeReference}
          setAllowAiProcessing={setAllowAiProcessing}
          elapsedSeconds={elapsedSeconds}
          keysStatus={accountUser?.isAdmin ? keysStatus : null}
          aiFeedback={aiFeedback}
          applySupervisorDraft={applySupervisorDraft}
          setAiFeedback={setAiFeedback}
          visualPlan={visualPlan}
          generateImage={generateImage}
          imageLoadingIndex={imageLoadingIndex}
          generatedImages={generatedImages}
        />
      )}

      {/* ========================================================
          PROJECT CREATION WIZARD MODAL
         ======================================================== */}
      {isNewProjectModalOpen && (
        <ProjectSetup
          topicOnly={topicOnly}
          setTopicOnly={setTopicOnly}
          startTopics={startTopics}
          setIsNewProjectModalOpen={open => { setIsNewProjectModalOpen(open); if (!open) setTopicOnly(false); }}
          projectSetupMode={projectSetupMode}
          handleCreateProject={handleCreateProject}
          setProjectSetupMode={setProjectSetupMode}
          setFormError={setFormError}
          newDegree={newDegree}
          setNewDegree={setNewDegree}
          resetTopicSuggestions={resetTopicSuggestions}
          newDept={newDept}
          setNewDept={setNewDept}
          newInstitution={newInstitution}
          setNewInstitution={setNewInstitution}
          newStudentName={newStudentName}
          setNewStudentName={setNewStudentName}
          newMatricNumber={newMatricNumber}
          setNewMatricNumber={setNewMatricNumber}
          newFaculty={newFaculty}
          setNewFaculty={setNewFaculty}
          newTopicInterest={newTopicInterest}
          setNewTopicInterest={setNewTopicInterest}
          topicConsent={topicConsent}
          setTopicConsent={setTopicConsent}
          generateTopicIdeas={generateTopicIdeas}
          topicIdeasLoading={topicIdeasLoading}
          accountUser={accountUser}
          topicAssistError={topicAssistError}
          topicIdeas={topicIdeas}
          selectedTopicIdea={selectedTopicIdea}
          setSelectedTopicIdea={setSelectedTopicIdea}
          setNewTitle={setNewTitle}
          newSupervisor={newSupervisor}
          setNewSupervisor={setNewSupervisor}
          newTargetDate={newTargetDate}
          setNewTargetDate={setNewTargetDate}
          newTitle={newTitle}
          handleChapterFileChange={handleChapterFileChange}
          chapterFiles={chapterFiles}
          setGuidelineFile={setGuidelineFile}
          guidelineFile={guidelineFile}
          handleSourceFilesChange={handleSourceFilesChange}
          sourceFiles={sourceFiles}
          formError={formError}
          newStructure={newStructure}
          setNewStructure={setNewStructure}
          newCitation={newCitation}
          setNewCitation={setNewCitation}
          isAiLoading={isAiLoading}
        />
      )}

      {/* ========================================================
          VISUAL STUDIO (GENERATE, EDIT, DOWNLOAD, INSERT)
         ======================================================== */}
      {isVisualStudioOpen && (
        <VisualStudio
          setIsVisualStudioOpen={setIsVisualStudioOpen}
          visualKind={visualKind}
          setVisualKind={setVisualKind}
          setVisualError={setVisualError}
          visualTargetChapter={visualTargetChapter}
          setVisualTargetChapter={setVisualTargetChapter}
          setVisualTargetHeading={setVisualTargetHeading}
          currentChapter={currentChapter}
          visualInsertPosition={visualInsertPosition}
          setVisualInsertPosition={setVisualInsertPosition}
          project={project}
          visualDescription={visualDescription}
          setVisualDescription={setVisualDescription}
          visualSuppliedData={visualSuppliedData}
          setVisualSuppliedData={setVisualSuppliedData}
          allowAiProcessing={allowAiProcessing}
          setAllowAiProcessing={setAllowAiProcessing}
          visualError={visualError}
          handleGenerateVisual={handleGenerateVisual}
          visualGenerating={visualGenerating}
          handleDownloadVisual={handleDownloadVisual}
          setIsTableModalOpen={setIsTableModalOpen}
          setIsDiagramModalOpen={setIsDiagramModalOpen}
          tableCaption={tableCaption}
          setTableCaption={setTableCaption}
          tableHeaders={tableHeaders}
          setTableHeaders={setTableHeaders}
          tableRowsData={tableRowsData}
          setTableRowsData={setTableRowsData}
          diagramModalCaption={diagramModalCaption}
          setDiagramModalCaption={setDiagramModalCaption}
          diagramModalCode={diagramModalCode}
          setDiagramModalCode={setDiagramModalCode}
          visualPreviewRef={visualPreviewRef}
          visualPreviewError={visualPreviewError}
          visualNotes={visualNotes}
          visualTargetHeading={visualTargetHeading}
          getSectionHeadings={getSectionHeadings}
          handleInsertVisualIntoProject={handleInsertVisualIntoProject}
        />
      )}

      {/* ========================================================
          MODAL 2: INTERACTIVE TABLE BUILDER
         ======================================================== */}
      {isTableModalOpen && (
        <TableEditor
          setIsTableModalOpen={setIsTableModalOpen}
          tableError={tableError}
          tableCaption={tableCaption}
          setTableCaption={setTableCaption}
          applyTablePreset={applyTablePreset}
          tableHeaders={tableHeaders}
          setTableHeaders={setTableHeaders}
          tableRowsData={tableRowsData}
          setTableRowsData={setTableRowsData}
          handleInsertTableIntoEditor={handleInsertTableIntoEditor}
        />
      )}

      {/* ========================================================
          MODAL 3: DIAGRAM STUDIO (DRAW / INSERT DIAGRAM)
         ======================================================== */}
      {isDiagramModalOpen && (
        <DiagramEditor
          setIsDiagramModalOpen={setIsDiagramModalOpen}
          diagramModalCaption={diagramModalCaption}
          setDiagramModalCaption={setDiagramModalCaption}
          applyDiagramPreset={applyDiagramPreset}
          diagramModalCode={diagramModalCode}
          setDiagramModalCode={setDiagramModalCode}
          diagramModalPreviewRef={diagramModalPreviewRef}
          handleInsertDiagramIntoEditor={handleInsertDiagramIntoEditor}
        />
      )}

      {/* ========================================================
          MODAL 4: GEMINI API KEY FAILOVER POOL MANAGER
         ======================================================== */}
      {accountUser?.isAdmin && isKeyModalOpen && (
        <ApiKeys
          setIsKeyModalOpen={setIsKeyModalOpen}
          keysStatus={keysStatus}
          customApiKey={customApiKey}
          setCustomApiKey={setCustomApiKey}
          customKeyError={customKeyError}
          handleClearCustomKey={handleClearCustomKey}
          handleSaveCustomKey={handleSaveCustomKey}
        />
      )}

      {/* ========================================================
          MODAL 5: EXPORT PRELIMINARY PAGES, PROPOSAL, OR FULL PROJECT
         ======================================================== */}
      {isExportModalOpen && (
        <ExportOptions
          setIsExportModalOpen={setIsExportModalOpen}
          handleExportWord={handleExportWord}
          handleExportPdf={handleExportPdf}
        />
      )}

      {betaOpen && <Beta user={accountUser} view={activeView} close={() => setBetaOpen(false)} />}
      {isProfileModalOpen && accountUser && (
        <Profile
          profileBusy={profileBusy}
          setIsProfileModalOpen={setIsProfileModalOpen}
          handleProfileSubmit={handleProfileSubmit}
          profileName={profileName}
          setProfileName={setProfileName}
          accountUser={accountUser}
          profileError={profileError}
        />
      )}

      {isAccountModalOpen && (
        <Account
          topicsAfterAuth={topicsAfterAuth}
          setIsAccountModalOpen={open => { setIsAccountModalOpen(open); if (!open) setTopicsAfterAuth(false); }}
          setShowAccountPassword={setShowAccountPassword}
          accountMode={accountMode}
          handleAccountSubmit={handleAccountSubmit}
          showAccountPassword={showAccountPassword}
          accountError={accountError}
          accountNotice={accountNotice}
          setAccountMode={setAccountMode}
          setAccountError={setAccountError}
          setAccountNotice={setAccountNotice}
          accountBusy={accountBusy}
        />
      )}
    </div>
  );
}

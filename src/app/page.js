"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { countChapterWords } from "../lib/word-count";
import { buildDocxBlob, buildPrintableHtml, manuscriptFileName, parseBlocks } from "../lib/export-manuscript";
import { formatReference } from "../lib/references";
import { CHAPTER_STRUCTURES, buildChapters, exportWarnings, getSampleDedication, getSampleAcknowledgements, getSampleAbstract } from "../lib/nigerian-format";
import { sanitizeOrConvertMermaid, getDefaultChapterFlowchart, extractDiagramFromContent } from "../lib/diagram-utils";
import { sanitizeAcademicDraft } from "../lib/clean-draft";
import { calculateSamplingPlan, DEFAULT_SAMPLING_PLAN } from "../lib/methodology";
import { getAccountSession, registerAccount, signInAccount, signOutAccount, updateAccountProfile } from "./actions/auth";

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
        mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "neutral" });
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
  const [topicConsent, setTopicConsent] = useState(false);
  const [topicIdeasLoading, setTopicIdeasLoading] = useState(false);
  const [topicAssistError, setTopicAssistError] = useState("");
  const [newDept, setNewDept] = useState("Computer Science");
  const [newDegree, setNewDegree] = useState("B.Sc. Final Year Project");
  const [newInstitution, setNewInstitution] = useState("University of Lagos");
  const [newCitation, setNewCitation] = useState("APA 7th Edition");
  const [newStudentName, setNewStudentName] = useState("");
  const [newMatricNumber, setNewMatricNumber] = useState("");
  const [newFaculty, setNewFaculty] = useState("");
  const [newSupervisor, setNewSupervisor] = useState("");
  const [newTargetDate, setNewTargetDate] = useState("");

  const applyLoadedProject = (loadedProject) => {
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

  const loadAccountProject = async () => {
    const accountResult = await getAccountSession();
    if (accountResult.error) throw new Error(accountResult.error);
    const user = accountResult.user;
    if (!user) {
      setAccountUser(null);
      setAccountReady(false);
      setSavedProjects([]);
      return null;
    }

    setAccountUser(user);
    const fetchProjects = async () => {
      const response = await fetch("/api/projects");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load your saved projects.");
      return result.projects || [];
    };

    let projects = await fetchProjects();
    const localProjectData = localStorage.getItem("projectpilot_project");
    let localProject = null;
    if (localProjectData) {
      localProject = JSON.parse(localProjectData);
    }

    if (localProject?.id && !projects.some((savedProject) => savedProject.id === localProject.id)) {
      const saveResponse = await fetch("/api/projects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project: localProject })
      });
      const saveResult = await saveResponse.json();
      if (!saveResponse.ok) {
        throw new Error(saveResult.error || "Could not move your browser project to your account.");
      }
      projects = await fetchProjects();
    }

    setSavedProjects(projects);
    setProjectsError("");
    const projectToOpen = localProject?.id
      ? projects.find((savedProject) => savedProject.id === localProject.id)
      : projects[0];

    if (!projectToOpen) {
      applyLoadedProject(EMPTY_PROJECT);
      localStorage.removeItem("projectpilot_project");
      setAccountReady(true);
      return user;
    }

    const projectResponse = await fetch(`/api/projects?id=${encodeURIComponent(projectToOpen.id)}`);
    const projectResult = await projectResponse.json();
    if (!projectResponse.ok) {
      throw new Error(projectResult.error || "Could not load your saved project.");
    }

    applyLoadedProject(projectResult.project);
    localStorage.removeItem("projectpilot_project");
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
      if (accountReady && project.id) {
        const saveResponse = await fetch("/api/projects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project })
        });
        const saveResult = await saveResponse.json();
        if (!saveResponse.ok) {
          throw new Error(saveResult.error || "Could not save your current project before opening another.");
        }
        setSavedProjects((currentProjects) => currentProjects.map((savedProject) =>
          savedProject.id === project.id
            ? { ...savedProject, updatedAt: saveResult.updatedAt }
            : savedProject
        ));
      }

      const response = await fetch(`/api/projects?id=${encodeURIComponent(projectId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not open this project.");

      applyLoadedProject(result.project);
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
        setAccountMode("sign-in");
        setShowAccountPassword(false);
        const user = await loadAccountProject();
        if (user) {
          setIsAccountModalOpen(false);
          setShowAccountPassword(false);
          setActiveView("dashboard");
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
      let localProject = null;
      if (accountReady && project.id) {
        const saveResponse = await fetch("/api/projects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project })
        });
        const saveResult = await saveResponse.json();
        if (!saveResponse.ok) throw new Error(saveResult.error || "Could not save your latest project changes.");
      }
      if (!accountReady) {
        try {
          const savedLocally = localStorage.getItem("projectpilot_project");
          if (savedLocally) localProject = JSON.parse(savedLocally);
        } catch (error) {
          console.error("Could not restore the browser-saved project after sign out:", error);
        }
      }

      const result = await signOutAccount();
      if (result.error) {
        setAccountError(result.error);
        setIsAccountModalOpen(true);
        return;
      }

      if (accountReady) localStorage.removeItem("projectpilot_project");
      setAccountUser(null);
      setAccountReady(false);
      setSavedProjects([]);
      applyLoadedProject(localProject || EMPTY_PROJECT);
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
    setMounted(true);
    fetch("/api/page-view?path=%2F", { method: "POST", keepalive: true }).catch(() => {});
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

    let localProject = null;
    try {
      const saved = localStorage.getItem("projectpilot_project");
      if (saved) {
        localProject = JSON.parse(saved);
        applyLoadedProject(localProject);
      } else {
        setEditorText("");
      }
    } catch (error) {
      console.error("Could not load the browser-saved project:", error);
      setEditorText("");
    }

    loadAccountProject().catch((error) => {
      setProjectsError(error.message || "Could not load your saved projects.");
      setSaveStatus(error.message || "Could not connect to your account.");
    });
  }, []);

  useEffect(() => {
    if (!mounted || !project.id) return;

    if (!accountUser) {
      try {
        localStorage.setItem("projectpilot_project", JSON.stringify(project));
        setSaveStatus("Saved on this device");
      } catch {
        setSaveStatus("Could not save this project on this device");
      }
      return;
    }

    if (!accountReady) return;

    let cancelled = false;
    const timeout = setTimeout(async () => {
      setSaveStatus("Saving to your account...");
      try {
        const response = await fetch("/api/projects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not save your project.");
        if (!cancelled) {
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
        if (!cancelled) setSaveStatus(`Cloud save failed: ${error.message || "Please retry."}`);
      }
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [accountReady, accountUser, mounted, project]);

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
        mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "dark" });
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
          ...(customApiKey ? { "x-gemini-api-key": customApiKey } : {})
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
      mermaid.initialize({ startOnLoad: false, securityLevel: "loose", theme: "neutral" });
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
    if (!projectContext?.guideline || !projectContext?.sources?.length) {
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
          ...(customApiKey ? { "x-gemini-api-key": customApiKey } : {})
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
          guideline: projectContext.guideline,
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
      if (!response.ok) throw new Error(result.error || "Chapter generation failed.");
      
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
          ...(customApiKey ? { "x-gemini-api-key": customApiKey } : {})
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

  const searchSources = async (event) => {
    event.preventDefault();
    setSourceSearchError("");
    setIsSearchingSources(true);
    try {
      const response = await fetch(`/api/find-sources?q=${encodeURIComponent(sourceQuery)}`);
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
          ...(customApiKey ? { "x-gemini-api-key": customApiKey } : {})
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
          ...(customApiKey ? { "x-gemini-api-key": customApiKey } : {})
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
    const preliminaryOnly = options.preliminaryOnly === true;
    const isProposal = Boolean(maxChapter && maxChapter <= 3);

    try {
      setAiFeedback(preliminaryOnly
        ? "Compiling Preliminary Pages (.docx)..."
        : isProposal
          ? "Compiling Chapters 1–3 Research Proposal (.docx)..."
          : "Compiling Full Manuscript (.docx)...");
      const blob = await buildDocxBlob(project, { ...options, maxChapter });
      const url = URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");
      downloadLink.href = url;
      downloadLink.download = `${manuscriptFileName(project, maxChapter, options)}.docx`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(url);
      setAiFeedback(
        preliminaryOnly
          ? "✅ Preliminary Pages (.docx) downloaded successfully!"
          : isProposal
            ? "✅ Chapters 1 to 3 Research Proposal (.docx) downloaded successfully! Ready for supervisor review & defense."
            : "✅ Full Manuscript (.docx) downloaded successfully!"
      );
    } catch (error) {
      setAiFeedback(`Could not create the DOCX file: ${error.message}`);
    }
  };

  const handleExportPdf = (maxChapter = null, options = {}) => {
    if (!checkExportReady(maxChapter, options)) return;
    const preliminaryOnly = options.preliminaryOnly === true;
    const isProposal = Boolean(maxChapter && maxChapter <= 3);
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setAiFeedback("Allow pop-ups for this page, then choose Export PDF again.");
      return;
    }
    printWindow.document.open();
    printWindow.document.write(buildPrintableHtml(project, { ...options, maxChapter }));
    printWindow.document.close();
    printWindow.focus();
    printWindow.onload = () => printWindow.print();
    setTimeout(() => printWindow.print(), 500);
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

  const resetTopicSuggestions = () => {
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
    if (!topicConsent) {
      setTopicAssistError("Confirm that you want your department, institution, and research interest sent to the AI service for topic suggestions.");
      return;
    }
    if (newTopicInterest.trim().length < 8) {
      setTopicAssistError("Describe your research interest in at least 8 characters.");
      return;
    }

    setTopicIdeasLoading(true);
    setTopicIdeas([]);
    try {
      const response = await fetch("/api/generate-topics", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(customApiKey ? { "x-gemini-api-key": customApiKey } : {})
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
      if (!response.ok) throw new Error(result.error || "Could not generate topic suggestions.");
      setTopicIdeas(result.suggestions || []);
    } catch (error) {
      setTopicAssistError(error.message || "Could not generate topic suggestions. Check your connection and try again.");
    } finally {
      setTopicIdeasLoading(false);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setFormError("");
    const continuingProject = projectSetupMode === "continue";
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
      let totalSourceChars = 0;
      for (const file of sourceFiles) {
        const identity = fileIdentity(file);
        if (appendedSources.has(identity)) continue;
        appendedSources.add(identity);
        const extractedSource = identity === guidelineIdentity && guidelineResult
          ? { name: file.name, content: guidelineResult.content }
          : await extractDocument(file, "source");
        const content = extractedSource.content.slice(0, Math.max(0, 300000 - totalSourceChars));
        totalSourceChars += content.length;
        sourceResults.push({ ...extractedSource, content });
      }
      const chapterResults = [];
      let totalChapterChars = 0;
      for (const file of continuingProject ? chapterFiles : []) {
        const chapter = await extractDocument(file, "chapter");
        const content = chapter.content.slice(0, Math.max(0, 180000 - totalChapterChars));
        totalChapterChars += content.length;
        chapterResults.push({ ...chapter, content });
      }
      const extracted = {
        guideline: guidelineResult?.content || "",
        guidelineName: guidelineResult?.name || "Structure inferred from Chapters 1-3",
        guidelineProvided: Boolean(guidelineResult),
        sources: sourceResults,
        previousChapters: chapterResults.map((chapter, index) => ({ number: index + 1, ...chapter }))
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

  if (!mounted) {
    return null;
  }

  return (
    <div suppressHydrationWarning style={{ minHeight: "100svh", display: "flex", flexDirection: "column" }}>
      {/* ========================================================
          NAVIGATION BAR
         ======================================================== */}
      <header className="navbar">
        <div className="container nav-inner">
          <div className="logo-brand" onClick={() => setActiveView("landing")}>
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
          </div>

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
                  Academic Integrity
                </button>
              </li>
            </ul>
          </nav>

          <div className="nav-actions">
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
        <main>
          {/* HERO SECTION */}
          <section className="hero-section">
            <svg className="hero-ribbon" viewBox="0 0 1440 520" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <defs>
                <linearGradient id="hero-ribbon-gradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.05" />
                  <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#818cf8" stopOpacity="0.08" />
                </linearGradient>
              </defs>
              <path d="M-80 28 C 170 42, 148 344, 438 344 S 810 132, 1058 232 S 1310 430, 1520 438 L1520 500 C 1270 494, 1170 304, 1010 294 S 682 425, 414 405 S 128 115,-80 104 Z" fill="url(#hero-ribbon-gradient)" />
              <path d="M-70 68 C 176 78, 180 365, 456 365 S 820 150, 1070 254 S 1334 448, 1510 454" fill="none" stroke="#60a5fa" strokeOpacity="0.34" strokeWidth="2" />
            </svg>
            <div className="container hero-content">
              <div className="badge badge-violet">
                <span className="pulse-dot"></span>
                <span>Early prototype • Academic project workspace for Nigerian students</span>
              </div>

              <h1 className="hero-title">
                A clearer path from research topic to{" "}
                <span className="text-gradient-alt">project draft</span>.
              </h1>

              <p className="hero-subtitle">
                Plan, draft, and review your research project in one workspace, shaped by your department&apos;s guidance and the materials you provide. Review every AI draft with your supervisor before submission.
              </p>

              <div className="hero-cta-group">
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => setIsNewProjectModalOpen(true)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <span>Start a project</span>
                </button>
                <button
                  className="btn btn-secondary btn-lg"
                  onClick={() => navigateToLandingSection("features")}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polygon points="5 3 19 12 5 21 5 3"></polygon>
                  </svg>
                  <span>Explore the platform</span>
                </button>
              </div>

              <p className="hero-capability-line">Department-guided setup <span>·</span> Student-reviewed drafts <span>·</span> Supervisor feedback tracking</p>

              {/* INTERACTIVE MOCKUP SHOWCASE */}
              <div className="hero-mockup-wrapper">
                <div className="editor-window">
                  <div className="window-header">
                    <div className="window-dots">
                      <div className="dot dot-red"></div>
                      <div className="dot dot-yellow"></div>
                      <div className="dot dot-green"></div>
                    </div>
                    <div className="window-title">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                      </svg>
                      <span>ProjectPilot Studio • Chapter 1: Introduction</span>
                    </div>
                    <div className="window-stats">
                      <span><strong>2,480</strong> words</span>
                      <span>•</span>
                      <span style={{ color: "var(--emerald-400)" }}>Auto-saved 1m ago</span>
                    </div>
                  </div>

                  <div style={{ padding: "32px", textAlign: "left", background: "#060b1b" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                      <span className="badge badge-cyan">Section 1.2 — Statement of the Problem</span>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => setActiveView("studio")}
                      >
                        Open Interactive Studio →
                      </button>
                    </div>

                    <p style={{ color: "#cbd5e1", fontSize: "0.98rem", lineHeight: "1.7", marginBottom: "16px" }}>
                      &ldquo;Despite massive financial investments by Nigerian deposit money banks in generative AI and automated decision support systems, empirical evidence regarding their contribution to operational risk reduction remains fragmented. High cyber-threat vulnerabilities, regulatory shifts under the Nigeria Data Protection Act (NDPA 2023), and telecommunication latency introduce significant friction in continuous financial intermediation...&rdquo;
                    </p>

                    <div style={{ background: "rgba(99, 102, 241, 0.12)", border: "1px solid rgba(139, 92, 246, 0.3)", borderRadius: "10px", padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span style={{ fontSize: "1.2rem" }}>✨</span>
                        <span style={{ fontSize: "0.88rem", color: "var(--violet-300)" }}>
                          <strong>Illustrative example:</strong> Review each citation against an approved scholarly record and check the problem statement and objectives with your supervisor.
                        </span>
                      </div>
                      <span className="badge badge-violet">Example only</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* PILOT CAPABILITIES (NO UNVERIFIED USAGE CLAIMS) */}
          <section className="container">
            <div className="glass-card stats-bar">
              <div className="stat-item">
                <div className="stat-number">Plan</div>
                <div className="stat-label">Draft topics and review them with a supervisor</div>
              </div>
              <div className="stat-item">
                <div className="stat-number">Draft</div>
                <div className="stat-label">Write chapters using supplied project material</div>
              </div>
              <div className="stat-item">
                <div className="stat-number">Review</div>
                <div className="stat-label">Track supervisor feedback and chapter links</div>
              </div>
              <div className="stat-item">
                <div className="stat-number">Export</div>
                <div className="stat-label">Prepare Word or PDF drafts for review</div>
              </div>
            </div>
          </section>

          {/* 6 CORE FEATURES (PRD SCOPE) */}
          <section className="features-section" id="features">
            <div className="container">
              <div className="section-header">
                <div className="badge badge-violet">Early student pilot prototype</div>
                <h2 className="section-title">
                  A guided workspace from <span className="text-gradient">topic planning</span> to <span className="text-gradient-alt">manuscript review</span>
                </h2>
                <p className="section-subtitle">
                  Designed specifically around undergraduate and postgraduate project structures, supervisor feedback routines, and citation requirements.
                </p>
              </div>

              <div className="features-grid">
                {/* Feature 1 */}
                <div className="glass-card feature-card">
                  <div className="feature-icon-box">💡</div>
                  <h3 className="feature-title">AI Project Topic Assistant</h3>
                  <p className="feature-desc">
                    Generate draft topic options with problem statements, aims, objectives, and research questions from your department and interests. Suggestions are not confirmed as novel, approved, or feasible; review them with your supervisor.
                  </p>
                  <div className="feature-tag-list">
                    <span className="feature-tag">Feasibility questions</span>
                    <span className="feature-tag">Problem Statement</span>
                    <span className="feature-tag">Supervisor review</span>
                  </div>
                </div>

                {/* Feature 2 */}
                <div className="glass-card feature-card">
                  <div className="feature-icon-box">✍️</div>
                  <h3 className="feature-title">Chapter-by-Chapter Studio</h3>
                  <p className="feature-desc">
                    Draft and revise chapters using your department guideline, project documents, and previous chapters. Review each draft and include only research facts you can support.
                  </p>
                  <div className="feature-tag-list">
                    <span className="feature-tag">5-Chapter Format</span>
                    <span className="feature-tag">Live Autosave</span>
                    <span className="feature-tag">Word Counter</span>
                  </div>
                </div>

                {/* Feature 3 */}
                <div className="glass-card feature-card">
                  <div className="feature-icon-box">📚</div>
                  <h3 className="feature-title">Credible Source & Citation Manager</h3>
                  <p className="feature-desc">
                    Search OpenAlex for scholarly records, add relevant works to your reference list, and format references in supported styles. Check each record and confirm it supports the claim before citing it.
                  </p>
                  <div className="feature-tag-list">
                    <span className="feature-tag">APA 7th</span>
                    <span className="feature-tag">Harvard</span>
                    <span className="feature-tag">Auto-Bibliography</span>
                  </div>
                </div>

                {/* Feature 4 */}
                <div className="glass-card feature-card">
                  <div className="feature-icon-box">🔬</div>
                  <h3 className="feature-title">Chapter 3 Methodology Drafting</h3>
                  <p className="feature-desc">
                    Draft Chapter 3 and estimate sample size using Yamane or Cochran formulas. Treat the estimate as a planning aid and confirm the method with your supervisor.
                  </p>
                  <div className="feature-tag-list">
                    <span className="feature-tag">Yamane & Cochran estimates</span>
                    <span className="feature-tag">Assumptions saved with project</span>
                  </div>
                </div>

                {/* Feature 5 */}
                <div className="glass-card feature-card">
                  <div className="feature-icon-box">🛡️</div>
                  <h3 className="feature-title">Cross-Chapter Review Checklist</h3>
                  <p className="feature-desc">
                    Review how your questions, methods, findings, and conclusions connect. The checklist tracks your own review and does not claim to judge meaning automatically.
                  </p>
                  <div className="feature-tag-list">
                    <span className="feature-tag">Student-checked</span>
                    <span className="feature-tag">Chapter links</span>
                    <span className="feature-tag">Review tracking</span>
                  </div>
                </div>

                {/* Feature 6 */}
                <div className="glass-card feature-card">
                  <div className="feature-icon-box">📝</div>
                  <h3 className="feature-title">Supervisor Revision & DOCX Export</h3>
                  <p className="feature-desc">
                    Log supervisor corrections by chapter, review each revision, and export an editable Word (.docx) or print-ready PDF draft. Check your department&apos;s required formatting before submission.
                  </p>
                  <div className="feature-tag-list">
                    <span className="feature-tag">Feedback Tracker</span>
                    <span className="feature-tag">Word .docx Export</span>
                    <span className="feature-tag">Academic Preliminaries</span>
                  </div>
                </div>
              </div>
              <p className="visual-plan-note" style={{ marginTop: "20px", textAlign: "center" }}>
                Today&apos;s prototype is student-first. University-wide project records, duplicate-topic checks across schools, and supervisor portals are future plans, not available pilot features.
              </p>
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section className="how-section" id="how-it-works">
            <div className="container">
              <div className="section-header">
                <div className="badge badge-cyan">Structured 4-Step Process</div>
                <h2 className="section-title">How ProjectPilot Works</h2>
                <p className="section-subtitle">
                  We turn an intimidating, multi-month research hurdle into a transparent step-by-step progression.
                </p>
              </div>

              <div className="steps-grid">
                <div className="step-card">
                  <div className="step-number">01</div>
                  <h4 className="step-title">Setup & Topic Ideation</h4>
                  <p className="step-desc">
                    Provide your university, department, degree level, and research interest. Review draft topic suggestions, objectives, and research questions with your supervisor.
                  </p>
                </div>

                <div className="step-card">
                  <div className="step-number">02</div>
                  <h4 className="step-title">Generate Department Outline</h4>
                  <p className="step-desc">
                    Upload your department guideline to extract a draft outline, then review it against the approved structure. ProjectPilot also prepares editable front matter.
                  </p>
                </div>

                <div className="step-card">
                  <div className="step-number">03</div>
                  <h4 className="step-title">Chapter-by-Chapter Drafting</h4>
                  <p className="step-desc">
                    Draft chapters from your project details and supplied sources. Add and check scholarly references before using them in your manuscript.
                  </p>
                </div>

                <div className="step-card">
                  <div className="step-number">04</div>
                  <h4 className="step-title">Supervisor Review & Export</h4>
                  <p className="step-desc">
                    Log supervisor corrections, complete the cross-chapter review checklist, and export a formatted Word or PDF draft for supervisor review.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="features-section" aria-labelledby="how-built-title">
            <div className="container">
              <div className="section-header">
                <div className="badge badge-violet">Clear about what the prototype does</div>
                <h2 id="how-built-title" className="section-title">What uses AI, data services, and direct checks?</h2>
              </div>
              <div className="features-grid">
                <article className="glass-card feature-card">
                  <h3 className="feature-title">AI-assisted drafting</h3>
                  <p className="feature-desc">Topic suggestions, outline extraction, chapter and abstract drafts, and supervisor-feedback revisions use Gemini when requested. Review outputs for accuracy and follow your institution&apos;s AI policy.</p>
                </article>
                <article className="glass-card feature-card">
                  <h3 className="feature-title">Account storage and scholarly search</h3>
                  <p className="feature-desc">Signed-in projects are stored in the connected Neon database. Scholarly searches query OpenAlex; students choose which results to add and check whether each source supports their claims.</p>
                </article>
                <article className="glass-card feature-card">
                  <h3 className="feature-title">Calculations, formatting, and student review</h3>
                  <p className="feature-desc">Yamane and Cochran estimates use deterministic formulas. Document extraction and export use application code. Students confirm the cross-chapter checklist and review every calculation and exported draft.</p>
                </article>
              </div>
            </div>
          </section>

          {/* ACADEMIC INTEGRITY BANNER */}
          <section className="integrity-section" id="academic-integrity">
            <div className="container">
              <div className="integrity-card">
                <div>
                  <div className="badge badge-emerald" style={{ marginBottom: "16px" }}>
                    Academic Ethics First
                  </div>
                  <h3 style={{ fontSize: "2rem", fontWeight: "800", color: "#ffffff", marginBottom: "16px", lineHeight: "1.25" }}>
                    Committed to Research Rigor, Not Shortcut Plagiarism.
                  </h3>
                  <p style={{ color: "var(--text-secondary)", fontSize: "1rem", lineHeight: "1.7" }}>
                    ProjectPilot is an early academic planning and drafting tool. AI-generated text and references can be wrong; review every claim and citation, follow your institution&apos;s AI policy, and confirm research decisions with your supervisor.
                  </p>
                </div>

                <div className="integrity-points">
                  <div className="integrity-point">
                    <div className="point-icon">✓</div>
                    <div>
                      <strong style={{ color: "#ffffff", display: "block" }}>Scholarly record search</strong>
                      <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                        Search OpenAlex metadata and add references deliberately. A matching record does not confirm that a source supports a particular claim.
                      </span>
                    </div>
                  </div>

                  <div className="integrity-point">
                    <div className="point-icon">✓</div>
                    <div>
                      <strong style={{ color: "#ffffff", display: "block" }}>Student review required</strong>
                      <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                        AI may draft prose. Students must check it, make it their own, and disclose AI use as required by their institution.
                      </span>
                    </div>
                  </div>

                  <div className="integrity-point">
                    <div className="point-icon">✓</div>
                    <div>
                      <strong style={{ color: "#ffffff", display: "block" }}>Department-guided, not a policy guarantee</strong>
                      <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                        Uploaded department guidance can inform the outline and formatting. Confirm current requirements with your department.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CTA BANNER */}
          <section className="container">
            <div className="cta-banner">
              <h2 style={{ fontSize: "2.4rem", fontWeight: "800", color: "#ffffff", marginBottom: "16px" }}>
                Ready to Complete Your Final-Year Project with Confidence?
              </h2>
              <p style={{ color: "var(--text-secondary)", fontSize: "1.1rem", maxWidth: "640px", margin: "0 auto 30px" }}>
                Try the early prototype and help shape a student pilot with feedback on the complete project workflow.
              </p>
              <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => setIsNewProjectModalOpen(true)}
                >
                  Create Your Project Now (Free)
                </button>
                <button
                  className="btn btn-secondary btn-lg"
                  onClick={() => setActiveView("dashboard")}
                >
                    Open Student Dashboard
                </button>
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="footer">
            <div className="container">
              <div className="footer-grid">
                <div className="footer-brand">
                  <div className="logo-brand">
                    <div className="logo-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4">
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path>
                        <path d="M6 6h10"></path>
                        <path d="M6 10h10"></path>
                      </svg>
                    </div>
                    <span>ProjectPilot</span>
                  </div>
                  <p>
                    AI-powered academic research and dissertation companion for final-year university students across Nigeria and international institutions.
                  </p>
                </div>

                <div className="footer-col">
                  <h4>Product</h4>
                  <ul className="footer-links">
                    <li><button className="footer-link" onClick={() => setActiveView("studio")}>Chapter Studio</button></li>
                    <li><button className="footer-link" onClick={() => setActiveView("dashboard")}>Student Dashboard</button></li>
                    <li><button className="footer-link" onClick={() => setIsNewProjectModalOpen(true)}>Topic Generator</button></li>
                    <li><button className="footer-link" onClick={() => handleExportWord(3)}>Download Ch 1–3 Proposal</button></li>
                    <li><button className="footer-link" onClick={() => handleExportWord()}>Full Word .docx Export</button></li>
                  </ul>
                </div>

                <div className="footer-col">
                  <h4>Academic Guides</h4>
                  <ul className="footer-links">
                    <li><span className="footer-link">APA 7th Edition Guide</span></li>
                    <li><span className="footer-link">Chapter 3 Methodology Guidance</span></li>
                  </ul>
                </div>

                <div className="footer-col">
                  <h4>Integrity & Policies</h4>
                  <ul className="footer-links">
                    <li><span className="footer-link">Academic Integrity Policy</span></li>
                    <li><span className="footer-link">NUC Project Guidelines</span></li>
                    <li><span className="footer-link">Privacy & NDPA Compliance</span></li>
                    <li><span className="footer-link">Supervisor Advisory Terms</span></li>
                  </ul>
                </div>
              </div>

              <div className="footer-bottom">
                <div>© 2026 ProjectPilot Technologies Inc. All rights reserved.</div>
                <div>Built for Nigerian student project workflows.</div>
              </div>
            </div>
          </footer>
        </main>
      )}

      {/* ========================================================
          VIEW 2: STUDENT DASHBOARD
         ======================================================== */}
      {activeView === "dashboard" && (
        <main className="dashboard-wrapper">
          <div className="container">
            <section className="glass-card" aria-labelledby="saved-projects-heading" style={{ padding: "24px", marginBottom: "28px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexWrap: "wrap", marginBottom: "18px" }}>
                <div>
                  <h2 id="saved-projects-heading" style={{ color: "#ffffff", fontSize: "1.25rem" }}>Your Projects</h2>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "3px" }}>
                    {accountUser ? "Projects saved to your account, including completed work." : "Your current project is saved on this device."}
                  </p>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => setIsNewProjectModalOpen(true)}>
                  + New Project
                </button>
              </div>

              {projectsError && (
                <p role="alert" style={{ color: "#fca5a5", fontSize: "0.88rem", marginBottom: "14px" }}>
                  {projectsError}
                </p>
              )}

              {accountUser && !accountReady ? (
                <p role="status" style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>Loading your saved projects...</p>
              ) : (accountUser ? savedProjects : project.id ? [project] : []).length > 0 ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "14px" }}>
                  {(accountUser ? savedProjects : project.id ? [project] : []).map((savedProject) => {
                    const isCompleted = Boolean(savedProject.completedAt);
                    return (
                      <article
                        key={savedProject.id}
                        className="glass-card"
                        style={{
                          padding: "18px",
                          borderColor: savedProject.id === project.id ? "rgba(139, 92, 246, 0.6)" : undefined
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                          <span className={`badge ${isCompleted ? "badge-emerald" : "badge-violet"}`}>
                            {isCompleted ? "Completed" : savedProject.id === project.id ? "In progress" : "Saved"}
                          </span>
                          {savedProject.id === project.id && (
                            <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>Current</span>
                          )}
                        </div>
                        <h3 style={{ color: "#ffffff", fontSize: "1rem", lineHeight: "1.4", marginTop: "12px", overflowWrap: "anywhere" }}>
                          {savedProject.title || "Untitled project"}
                        </h3>
                        <p style={{ color: "var(--text-secondary)", fontSize: "0.82rem", marginTop: "5px" }}>
                          {[savedProject.department, savedProject.institution].filter(Boolean).join(" • ") || "Academic project"}
                        </p>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginTop: "8px" }}>
                          {savedProject.updatedAt
                            ? `Last saved ${new Date(savedProject.updatedAt).toLocaleDateString()}`
                            : "Saved on this device"}
                        </p>
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => accountUser ? openSavedProject(savedProject.id) : setActiveView("studio")}
                            disabled={loadingProjectId === savedProject.id}
                          >
                            {loadingProjectId === savedProject.id
                              ? "Opening..."
                              : savedProject.id === project.id ? "Continue writing" : "Open project"}
                          </button>
                          {accountUser && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => updateProjectCompletion(savedProject.id, !isCompleted)}
                            >
                              {isCompleted ? "Reopen" : "Mark completed"}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div style={{ border: "1px dashed rgba(255,255,255,0.14)", borderRadius: "var(--radius-md)", padding: "22px", textAlign: "center" }}>
                  <p style={{ color: "var(--text-secondary)", marginBottom: "12px" }}>
                    No saved projects yet. Create a project and it will appear here.
                  </p>
                  {accountUser ? (
                    <p style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>Your projects will stay available here whenever you sign in.</p>
                  ) : (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setAccountMode("sign-in");
                        setAccountError("");
                        setAccountNotice("");
                        setIsAccountModalOpen(true);
                      }}
                    >
                      Sign in to sync projects across devices
                    </button>
                  )}
                </div>
              )}
            </section>

            {!project.id ? (
              <div className="glass-card" style={{ maxWidth: "720px", margin: "64px auto", padding: "36px", textAlign: "center" }}>
                <h1 style={{ color: "#ffffff", marginBottom: "12px" }}>Start with your project details</h1>
                <p style={{ color: "var(--text-secondary)", marginBottom: "24px" }}>
                  Your dashboard will show your chapters, writing progress, supervisor feedback, and submission details after you create a project.
                </p>
                <button className="btn btn-primary" onClick={() => setIsNewProjectModalOpen(true)}>
                  Set Up a Project
                </button>
              </div>
            ) : (
              <>
            <div className="dashboard-header">
              <div className="dashboard-greeting">
                <div className="badge badge-cyan" style={{ marginBottom: "8px" }}>
                  Active Candidate • Matric: {project.matricNumber}
                </div>
                <h1>Welcome back, {project.studentName}</h1>
                <p>
                  {project.degree} • {project.department}, {project.institution}
                </p>
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleExportWord(3)}
                  style={{
                    border: "1px solid rgba(139, 92, 246, 0.6)",
                    background: "rgba(139, 92, 246, 0.18)",
                    color: "#f3e8ff",
                    fontWeight: "600"
                  }}
                  title="Download Chapters 1 to 3 Proposal for departmental defense"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <span>Download Ch 1–3 Proposal (.docx)</span>
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => handleExportWord()} title="Download Full 5-Chapter Project">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                  </svg>
                  <span>Export Full Project (.docx)</span>
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setIsExportModalOpen(true)} title="Choose between Proposal (Ch 1-3) or Full Project (PDF / Word)">
                  <span>Export Options...</span>
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => setActiveView("studio")}>
                  <span>Continue Writing →</span>
                </button>
              </div>
            </div>

            {/* DASHBOARD STATS ROW */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "20px", marginBottom: "32px" }}>
              <div className="glass-card" style={{ padding: "20px", border: "1px solid rgba(139, 92, 246, 0.4)", background: "linear-gradient(135deg, rgba(139, 92, 246, 0.12), rgba(255, 255, 255, 0.03))" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.85rem", color: "var(--violet-300)", fontWeight: "600" }}>📖 70+ Page Target</span>
                  <span style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "10px", background: estimatedTotalPages >= 70 ? "rgba(16, 185, 129, 0.2)" : "rgba(139, 92, 246, 0.2)", color: estimatedTotalPages >= 70 ? "var(--emerald-400)" : "var(--violet-300)", fontWeight: "600" }}>
                    {estimatedTotalPages >= 70 ? "Target Met! 🎉" : `${Math.max(0, 70 - estimatedTotalPages)} pgs to goal`}
                  </span>
                </div>
                <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
                  ~{estimatedTotalPages} <span style={{ fontSize: "0.95rem", color: "var(--text-muted)", fontWeight: "500" }}>/ 70+ pages</span>
                </div>
                <div style={{ width: "100%", height: "6px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "3px", marginTop: "8px", overflow: "hidden" }}>
                  <div style={{ width: `${pageProgressPercent}%`, height: "100%", background: "linear-gradient(90deg, var(--violet-500), var(--emerald-400))", borderRadius: "3px" }} />
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "6px" }}>
                  {totalWords.toLocaleString()} chapter words + ~10 prelim pgs
                </div>
              </div>

              <div className="glass-card" style={{ padding: "20px" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Total Words Written</span>
                <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
                  {totalWords.toLocaleString()} <span style={{ fontSize: "0.9rem", color: "var(--violet-400)" }}>words</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--emerald-400)", marginTop: "4px" }}>
                  Counted across all project chapters
                </div>
              </div>

              <div className="glass-card" style={{ padding: "20px" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Manuscript Completion</span>
                <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
                  {overallProgress}%
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--cyan-400)", marginTop: "4px" }}>
                  {chaptersMeetingMinimum} of {Object.keys(project.chapters).length} chapters meet academic minimum
                </div>
              </div>

              <div className="glass-card" style={{ padding: "20px" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Supervisor Status</span>
                <div style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff", marginTop: "4px" }}>
                  {project.supervisorNotes.filter((n) => !n.resolved).length} Pending
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--amber-400)", marginTop: "4px" }}>
                  Supervisor: {project.supervisor || "Not set"}
                </div>
              </div>

              <div className="glass-card" style={{ padding: "20px" }}>
                <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Target Submission Date</span>
                <div style={{ fontSize: "1.4rem", fontWeight: "800", color: "#ffffff", marginTop: "8px" }}>
                  {project.targetDate}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "4px" }}>
                  Citation Style: {project.citationStyle}
                </div>
              </div>
            </div>

            <section className="glass-card" aria-labelledby="consistency-review-title" style={{ margin: "0 0 28px", padding: "22px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "8px" }}>
                <div>
                  <h3 id="consistency-review-title" style={{ margin: 0, color: "#fff", fontSize: "1.1rem" }}>Cross-chapter review</h3>
                  <p style={{ margin: "6px 0 0", color: "var(--text-muted)", fontSize: "0.84rem" }}>
                    Review these links yourself and mark them complete. This checklist tracks your review; it does not automatically verify meaning.
                  </p>
                </div>
                <span className="badge badge-violet">
                  {CONSISTENCY_REVIEW_ITEMS.filter((item) => project.consistencyReview?.[item.id]).length} / {CONSISTENCY_REVIEW_ITEMS.length} reviewed
                </span>
              </div>
              <div style={{ display: "grid", gap: "10px", marginTop: "16px" }}>
                {CONSISTENCY_REVIEW_ITEMS.map((item) => {
                  const reviewed = project.consistencyReview?.[item.id] === true;
                  return (
                    <div key={item.id} className="consistency-review-item" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", gap: "12px", alignItems: "center", padding: "12px", border: "1px solid rgba(148, 163, 184, 0.18)", borderRadius: "10px", background: "rgba(15, 23, 42, 0.45)" }}>
                      <div>
                        <strong style={{ color: "#fff", fontSize: "0.9rem" }}>{item.title}</strong>
                        <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: "0.8rem" }}>{item.prompt}</p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => { setCurrentChapter(item.chapters[0]); setActiveView("studio"); }}
                        aria-label={`Open Chapter ${item.chapters[0]} to review ${item.title.toLowerCase()}`}
                      >
                        Review Ch. {item.chapters.join(" & ")}
                      </button>
                      <label style={{ display: "flex", alignItems: "center", gap: "7px", color: reviewed ? "var(--emerald-400)" : "var(--text-secondary)", fontSize: "0.82rem", whiteSpace: "nowrap", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={reviewed}
                          onChange={(event) => setProject((current) => ({
                            ...current,
                            consistencyReview: { ...(current.consistencyReview || {}), [item.id]: event.target.checked }
                          }))}
                          aria-label={`Mark ${item.title.toLowerCase()} as ${reviewed ? "not reviewed" : "reviewed"}`}
                        />
                        Reviewed
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* MAIN DASHBOARD CONTENT */}
            <div className="dashboard-overview-grid">
              {/* Active Project Hero Card */}
              <div className="project-hero-card">
                <div className="project-badge-row">
                  <span className="badge badge-violet">{project.department}</span>
                  <span className="badge badge-emerald">Final Year Thesis</span>
                  <span className="badge badge-cyan">{project.citationStyle}</span>
                </div>

                <h2 className="project-title-large">{project.title}</h2>

                <div className="project-meta-row">
                  <span>🏛️ {project.institution}</span>
                  <span>👨‍🏫 {project.supervisor}</span>
                  <span>📅 Updated today</span>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem" }}>
                    <span style={{ color: "var(--text-secondary)" }}>Overall Completion Progress</span>
                    <span style={{ fontWeight: "700", color: "#ffffff" }}>{overallProgress}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${overallProgress}%` }}></div>
                  </div>
                </div>

                {/* Chapter breakdown */}
                <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginTop: "24px" }}>
                  Chapter-by-Chapter Milestones
                </h4>

                <div className="chapters-progress-list">
                  {Object.keys(project.chapters).map((num) => {
                    const ch = project.chapters[num];
                    const chapterWords = countChapterWords(`${ch.title || ""}\n${ch.content || ""}`);
                    const meetsMinimum = chapterWords >= 600;
                    return (
                      <div
                        key={num}
                        className="chapter-progress-row"
                        onClick={() => {
                          setCurrentChapter(Number(num));
                          setActiveView("studio");
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: "600", color: "#ffffff", fontSize: "0.95rem" }}>
                            {ch.title}
                          </div>
                          <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
                            {chapterWords.toLocaleString()} words (~{Math.max(1, Math.round(chapterWords / 280))} pages) • {chapterWords >= 2000 ? "full chapter depth" : chapterWords >= 600 ? "drafted" : "needs drafting"}
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                          <span
                            className={`badge ${chapterWords >= 2000 ? "badge-emerald" : chapterWords >= 600 ? "badge-violet" : "badge-amber"}`}
                          >
                            {chapterWords >= 2000 ? `~${Math.round(chapterWords / 280)} pgs (Complete)` : chapterWords >= 600 ? `~${Math.round(chapterWords / 280)} pgs (Draft)` : "In progress"}
                          </span>
                          <button className="btn btn-ghost btn-sm" style={{ padding: "4px 8px" }}>
                            Edit →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sidebar: Supervisor Notes & Quick Actions */}
              <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div className="glass-card supervisor-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff" }}>
                      Supervisor Notes
                    </h3>
                    <span className="badge badge-amber" style={{ background: "rgba(251, 191, 36, 0.15)", color: "var(--amber-400)", border: "1px solid rgba(251, 191, 36, 0.3)" }}>
                      {project.supervisorNotes.filter((n) => !n.resolved).length} Unresolved
                    </span>
                  </div>

                  {project.supervisorNotes.map((note) => (
                    <div key={note.id} className={`note-item ${note.resolved ? "resolved" : ""}`}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "4px" }}>
                        <span>Chapter {note.chapter} Feedback</span>
                        <span>{note.date}</span>
                      </div>
                      <p style={{ fontSize: "0.88rem", color: "#e2e8f0", lineHeight: "1.5" }}>
                        &ldquo;{note.text}&rdquo;
                      </p>
                      <div style={{ marginTop: "8px", display: "flex", justifyContent: "flex-end" }}>
                        <span style={{ fontSize: "0.75rem", color: note.resolved ? "var(--emerald-400)" : "var(--amber-400)", fontWeight: "600" }}>
                          {note.resolved ? "✓ Correction Resolved" : "● Needs Revision"}
                        </span>
                      </div>
                    </div>
                  ))}

                  <button
                    className="btn btn-secondary btn-sm"
                    style={{ width: "100%", marginTop: "8px" }}
                    onClick={() => {
                      const text = prompt("Enter supervisor feedback note:");
                      if (text) {
                        const newNote = {
                          id: "sn_" + Date.now(),
                          chapter: currentChapter,
                          date: "Today",
                          text,
                          resolved: false
                        };
                        const updated = {
                          ...project,
                          supervisorNotes: [newNote, ...project.supervisorNotes]
                        };
                        persistProject(updated);
                      }
                    }}
                  >
                    + Log New Supervisor Comment
                  </button>
                </div>

                <div className="glass-card" style={{ padding: "24px" }}>
                  <h4 style={{ fontSize: "1rem", fontWeight: "700", color: "#ffffff", marginBottom: "12px" }}>
                    Quick Project Actions
                  </h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <button className="btn btn-primary btn-sm" onClick={() => setActiveView("studio")}>
                      Open Chapter Studio
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleExportWord(3)}
                      style={{
                        border: "1px solid rgba(139, 92, 246, 0.5)",
                        background: "rgba(139, 92, 246, 0.14)",
                        color: "#f3e8ff",
                        fontWeight: "600",
                        textAlign: "left",
                        justifyContent: "flex-start"
                      }}
                      title="Download Chapters 1 to 3 Proposal for departmental defense"
                    >
                      📄 Download Ch 1–3 Proposal (.docx)
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleExportWord()}
                      style={{ textAlign: "left", justifyContent: "flex-start" }}
                      title="Download Full 5-Chapter Project Manuscript"
                    >
                      📚 Download Full Manuscript (.docx)
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setIsExportModalOpen(true)}
                      style={{ textAlign: "left", justifyContent: "flex-start", border: "1px solid rgba(255, 255, 255, 0.1)" }}
                      title="Choose Proposal or Full Project in Word or PDF"
                    >
                      🖨️ Export Options & PDF...
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setIsNewProjectModalOpen(true)}
                    >
                      + Create Another Project
                    </button>
                  </div>
                </div>
              </div>
            </div>
              </>
            )}
          </div>
        </main>
      )}

      {/* ========================================================
          VIEW 3: CHAPTER WRITING STUDIO WORKSPACE
         ======================================================== */}
      {activeView === "studio" && (
        <main className="workspace-container">
          {/* LEFT SIDEBAR: CHAPTERS & SUBSECTIONS */}
          <aside className="workspace-sidebar">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
              <span style={{ fontSize: "0.85rem", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.05em" }}>
                Chapters Outline
              </span>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: "2px 6px", fontSize: "0.75rem" }}
                onClick={() => setActiveView("dashboard")}
              >
                Dashboard
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {Object.keys(project.chapters).map(Number).sort((a, b) => a - b).map((num) => {
                const ch = project.chapters[num];
                const isActive = currentChapter === num;
                return (
                  <button
                    key={num}
                    onClick={() => setCurrentChapter(num)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "12px 14px",
                      borderRadius: "var(--radius-sm)",
                      background: isActive ? "rgba(99, 102, 241, 0.2)" : "rgba(255, 255, 255, 0.02)",
                      border: isActive
                        ? "1px solid rgba(139, 92, 246, 0.4)"
                        : "1px solid rgba(255, 255, 255, 0.05)",
                      color: isActive ? "#ffffff" : "var(--text-secondary)",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s ease"
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: "600", fontSize: "0.9rem" }}>
                        Chapter {num}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {ch?.title?.replace(/^Chapter (?:One|Two|Three|Four|Five|\\d+):?\\s*/i, "")}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: "0.74rem",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        background: "rgba(255, 255, 255, 0.08)",
                        color: "var(--text-secondary)"
                      }}
                    >
                      {(() => {
                        const chWords = countChapterWords(`${ch?.title || ""}\n${ch?.content || ""}`);
                        const chPages = Math.max(1, Math.round(chWords / 280));
                        return chWords >= 2000
                          ? `✓ ~${chPages} pgs`
                          : chWords > 0
                          ? `~${chPages} pgs`
                          : "Empty";
                      })()}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: "24px" }}>
              <span style={{ fontSize: "0.8rem", fontWeight: "700", textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.05em", display: "block", marginBottom: "10px" }}>
                Chapter {currentChapter} Sections
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {project.chapters[currentChapter]?.subsections?.map((sub, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: "0.8rem",
                      color: "var(--text-secondary)",
                      padding: "6px 10px",
                      borderRadius: "4px",
                      background: "rgba(255, 255, 255, 0.02)",
                      borderLeft: "2px solid var(--violet-500)"
                    }}
                  >
                    {sub}
                  </div>
                ))}
                {!project.chapters[currentChapter]?.subsections?.length && (
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: "1.5" }}>
                    Chapter headings will follow your uploaded department guideline.
                  </p>
                )}
              </div>
            </div>

            {/* PROPOSAL DEFENSE STATUS & EXPORT CARD */}
            <div
              style={{
                marginTop: "24px",
                padding: "14px",
                borderRadius: "var(--radius-sm)",
                background: "linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(99, 102, 241, 0.08))",
                border: "1px solid rgba(139, 92, 246, 0.35)"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                <span style={{ fontSize: "1.05rem" }}>🎓</span>
                <span style={{ fontSize: "0.85rem", fontWeight: "700", color: "#f3e8ff" }}>
                  Chapters 1–3 Proposal
                </span>
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--violet-200)", lineHeight: "1.4", margin: "0 0 10px 0" }}>
                Universities require Chapters 1–3 approved for proposal defense before data gathering (Chapters 4 & 5).
              </p>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleExportWord(3)}
                  style={{
                    flex: 1,
                    fontSize: "0.76rem",
                    padding: "6px 8px",
                    background: "rgba(139, 92, 246, 0.25)",
                    border: "1px solid rgba(139, 92, 246, 0.6)",
                    color: "#ffffff"
                  }}
                  title="Download Chapters 1 to 3 Word Document"
                >
                  📄 Word (.docx)
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleExportPdf(3)}
                  style={{
                    fontSize: "0.76rem",
                    padding: "6px 8px",
                    border: "1px solid rgba(255, 255, 255, 0.15)"
                  }}
                  title="Export Proposal PDF"
                >
                  PDF
                </button>
              </div>
            </div>
          </aside>

          {/* CENTER: EDITING CANVAS */}
          <section className="workspace-editor-area">
            {/* Toolbar */}
            <div className="editor-toolbar">
              <div className="editor-toolbar-info" style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <span className="badge badge-violet">{project.chapters[currentChapter]?.title}</span>
                <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  {saveStatus}
                </span>
                <select
                  className="studio-mobile-chapter-select"
                  aria-label="Select chapter"
                  value={currentChapter}
                  onChange={(event) => setCurrentChapter(Number(event.target.value))}
                >
                  {Object.keys(project.chapters).map(Number).sort((a, b) => a - b).map((chapterNumber) => (
                    <option key={chapterNumber} value={chapterNumber}>Chapter {chapterNumber}</option>
                  ))}
                </select>
              </div>

              <div className="editor-toolbar-actions" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "0.83rem", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span><strong>{wordCount.toLocaleString()}</strong> words (~{Math.max(1, Math.round(wordCount / 280))} pgs)</span>
                  <span style={{ color: "var(--text-muted)" }}>•</span>
                  <span style={{ color: "var(--violet-300)", fontWeight: "600" }}>Project: ~{estimatedTotalPages} / 70+ pgs</span>
                </span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleExportWord(3)}
                  style={{
                    border: "1px solid rgba(139, 92, 246, 0.6)",
                    background: "rgba(139, 92, 246, 0.16)",
                    color: "#f3e8ff",
                    fontWeight: "600",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                  title="Download Chapters 1 to 3 Research Proposal for defense"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <span>Export Ch 1–3 (Proposal)</span>
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => handleExportWord()} title="Export Full 5-Chapter Manuscript">
                  Export Full DOCX
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setIsExportModalOpen(true)} title="More export options (PDF, Proposal vs Full)">
                  Export Options...
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setSaveStatus("Saving changes...");
                    setProject({ ...project });
                  }}
                >
                  Save Draft
                </button>
              </div>
            </div>

            {/* WORD-FRIENDLY FORMATTING RIBBON */}
            <div className="word-ribbon">
              <div className="ribbon-group">
                <button
                  className={`ribbon-btn ${editorViewMode === "editor" ? "active" : ""}`}
                  onClick={() => setEditorViewMode("editor")}
                  title="Edit draft text"
                >
                  <span>📝</span> Draft Editor
                </button>
                <button
                  className={`ribbon-btn ${editorViewMode === "preview" ? "active" : ""}`}
                  onClick={() => setEditorViewMode("preview")}
                  title="Live formatted Word-style manuscript preview"
                >
                  <span>👁️</span> Word Preview
                </button>
              </div>

              <div className="ribbon-group">
                <button
                  className="ribbon-btn ribbon-btn-primary"
                  onClick={() => openVisualStudio("table")}
                  title="Describe, generate, edit, download, or insert a project table"
                >
                  <span>⊞</span> <strong>Tables & Diagrams</strong>
                </button>
                <button
                  className="ribbon-btn"
                  onClick={() => openVisualStudio("flowchart")}
                  title="Describe, generate, edit, download, or insert an academic flowchart"
                >
                  <span>📊</span> <strong>Generate Flowchart</strong>
                </button>
              </div>

              <div className="ribbon-group">
                <button className="ribbon-btn" onClick={() => insertFormatting("bold")} title="Bold (**text**)">
                  <strong>B</strong>
                </button>
                <button className="ribbon-btn" onClick={() => insertFormatting("italic")} title="Italic (*text*)">
                  <em>I</em>
                </button>
                <button className="ribbon-btn" onClick={() => insertFormatting("h2")} title="Insert Section Heading">
                  H2
                </button>
                <button className="ribbon-btn" onClick={() => insertFormatting("h3")} title="Insert Subsection Heading">
                  H3
                </button>
                <button className="ribbon-btn" onClick={() => insertFormatting("bullet")} title="Bullet List">
                  • List
                </button>
                <button className="ribbon-btn" onClick={() => insertFormatting("numbered")} title="Numbered List">
                  1. List
                </button>
                <button className="ribbon-btn" onClick={() => insertFormatting("quote")} title="Blockquote">
                  ❝ Quote
                </button>
                <button
                  className="ribbon-btn"
                  onClick={handleCleanDraftFormatting}
                  title="Remove all markdown signs (**, ##, <br/>) and standardize academic formatting"
                  style={{ color: "#38bdf8", border: "1px solid rgba(56, 189, 248, 0.3)", marginLeft: "4px" }}
                >
                  <span>✨</span> Clean Formatting
                </button>
              </div>
            </div>

            {/* Content Area: Editor or Word Preview */}
            <div className="editor-content-box">
              {editorViewMode === "editor" ? (
                <>
                  <input
                    className="editor-title-input"
                    value={project.chapters[currentChapter]?.title || ""}
                    onChange={(e) => {
                      setPendingSupervisorDraft(null);
                      const updatedChapters = {
                        ...project.chapters,
                        [currentChapter]: {
                          ...project.chapters[currentChapter],
                          title: e.target.value
                        }
                      };
                      const updatedProject = { ...project, chapters: updatedChapters };
                      persistProject(updatedProject);
                    }}
                  />

                  {/* PROMINENT VISUAL FLOWCHART CARD IN DRAFT EDITOR */}
                  {diagramCode ? (
                    <div className="studio-flowchart-card">
                      <div className="studio-flowchart-header">
                        <div className="studio-flowchart-title">
                          <span style={{ fontSize: "1.2rem" }}>📊</span>
                          <div>
                            <h4>Figure {currentChapter}.1: Methodological & Conceptual Framework Flowchart</h4>
                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              Live visual rendering • Embedded in Chapter {currentChapter} manuscript
                            </span>
                          </div>
                          <span className="studio-flowchart-badge">Active Visual</span>
                        </div>
                        <div className="studio-flowchart-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openDiagramStudioModal(diagramCode, `Figure ${currentChapter}.1: Methodological Framework`)}
                            title="Edit flowchart nodes, text, and structure in Diagram Studio"
                          >
                            ✏️ Edit Diagram
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleRegenerateChapterFlowchart}
                            title="Regenerate or reset to standard university chapter framework"
                          >
                            🔄 Reset
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleDownloadDiagramSvg}
                            title="Download high-resolution SVG of this flowchart"
                          >
                            💾 Download SVG
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setIsFlowchartCardVisible(!isFlowchartCardVisible)}
                            title={isFlowchartCardVisible ? "Collapse diagram preview" : "Expand diagram preview"}
                          >
                            {isFlowchartCardVisible ? "▲ Collapse" : "▼ Expand"}
                          </button>
                        </div>
                      </div>

                      {isFlowchartCardVisible && (
                        <>
                          <div className="studio-flowchart-body">
                            <MermaidDiagram code={diagramCode} id={`active-ch${currentChapter}`} />
                          </div>
                          <div className="studio-flowchart-caption">
                            *Figure {currentChapter}.1: Methodological Framework, Variable Interaction & System Architecture.*
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="studio-flowchart-empty-card">
                      <div className="studio-flowchart-empty-info">
                        <span className="studio-flowchart-empty-icon">📊</span>
                        <div>
                          <strong style={{ color: "#ffffff", fontSize: "0.95rem" }}>
                            No Flowchart Embedded in Chapter {currentChapter}
                          </strong>
                          <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                            Academic dissertations require a visual framework (Conceptual, Design, or Data Flow).
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleRegenerateChapterFlowchart}
                        style={{ whiteSpace: "nowrap" }}
                      >
                        + Generate Chapter {currentChapter} Flowchart
                      </button>
                    </div>
                  )}

                  <textarea
                    ref={editorTextareaRef}
                    className="editor-textarea"
                    value={editorText}
                    onChange={handleEditorChange}
                    placeholder="Draft your chapter here. Use the Insert Table and Draw Diagram tools above to add academic visuals directly into your manuscript..."
                  />
                  <div className={`word-count-status ${wordCount >= 1800 ? "meets-minimum" : ""}`} aria-live="polite" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>
                      {wordCount >= 1800
                        ? `✓ Chapter Drafted (${wordCount.toLocaleString()} words, ~${Math.round(wordCount / 280)} pages)`
                        : wordCount >= 600
                        ? `✓ Chapter Drafted (${wordCount.toLocaleString()} words, ~${Math.round(wordCount / 280)} pgs). Review it and expand sections that need more detail.`
                        : `${wordCount.toLocaleString()} words (~${Math.max(1, Math.round(wordCount / 280))} pages) • Aim for 1,800–2,400 focused words per chapter.`}
                    </span>
                    <span style={{ fontSize: "0.8rem", color: "var(--violet-300)", fontWeight: "600" }}>
                      Manuscript: ~{estimatedTotalPages} / 70+ pgs target
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="word-preview-toolbar" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <div style={{ fontSize: "0.85rem", color: "var(--violet-300)", display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>👁️</span> <strong>Word Manuscript Preview (APA 7th Format)</strong> • Chapter {currentChapter}
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditorViewMode("editor")}>
                      ✏️ Edit Draft
                    </button>
                  </div>

                  <div className="word-manuscript-paper">
                    <h1>{project.chapters[currentChapter]?.title || `Chapter ${currentChapter}`}</h1>
                    {parseBlocks(editorText).map((block, idx) => {
                      if (block.type === "heading") {
                        return <h2 key={idx}>{block.text}</h2>;
                      }
                      if (block.type === "table") {
                        return (
                          <div key={idx} className="apa-preview-table-wrap">
                            {block.caption && <div className="apa-table-caption"><em>{block.caption}</em></div>}
                            <table className="apa-preview-table">
                              <thead>
                                <tr>
                                  {block.headers.map((h, i) => (
                                    <th key={i}>{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {block.rows.map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {row.map((cell, cIdx) => (
                                      <td key={cIdx}>{cell}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      }
                      if (block.type === "diagram") {
                        return (
                          <div key={idx} className="diagram-preview-card">
                            <MermaidDiagram code={block.code} id={`ch${currentChapter}-b${idx}`} />
                            {block.caption && <div className="diagram-figure-caption">{block.caption}</div>}
                          </div>
                        );
                      }
                      if (block.type === "list") {
                        return <p key={idx} className="list">{block.text}</p>;
                      }
                      return <p key={idx} className="paragraph">{block.text}</p>;
                    })}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* RIGHT SIDEBAR: AI ACADEMIC ASSISTANT */}
          <aside className="workspace-ai-panel">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span style={{ fontSize: "1.1rem" }}>🏛️</span>
                <h3 style={{ fontSize: "1rem", fontWeight: "700", color: "#ffffff" }}>
                  Full-Blown Chapter Author
                </h3>
              </div>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", lineHeight: "1.4" }}>
                Authors complete, focused academic chapter drafts (about 1,800–2,400 words), written without outlines or placeholders.
              </p>

              <div style={{ padding: "10px 12px", background: "rgba(139, 92, 246, 0.12)", border: "1px solid rgba(139, 92, 246, 0.25)", borderRadius: "8px", marginTop: "10px", marginBottom: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem" }}>
                  <span style={{ fontWeight: "700", color: "var(--violet-200)" }}>🎯 70+ Page Goal</span>
                  <span style={{ color: estimatedTotalPages >= 70 ? "var(--emerald-400)" : "var(--violet-300)", fontWeight: "700" }}>
                    ~{estimatedTotalPages} / 70+ pgs ({pageProgressPercent}%)
                  </span>
                </div>
                <div style={{ width: "100%", height: "4px", background: "rgba(255, 255, 255, 0.1)", borderRadius: "2px", marginTop: "6px", overflow: "hidden" }}>
                  <div style={{ width: `${pageProgressPercent}%`, height: "100%", background: "linear-gradient(90deg, var(--violet-500), var(--emerald-400))", borderRadius: "2px" }} />
                </div>
              </div>
            </div>

            <div className="ai-card supervisor-feedback-card">
              <h4>Supervisor feedback for Chapter {currentChapter}</h4>
              <p className="visual-plan-note">
                Paste written corrections or paste/upload screenshots of marked-up pages. Gemini will use this feedback to revise the current draft. The original stays unchanged until you approve the preview.
              </p>
              <textarea
                className="refinement-input"
                rows="4"
                value={currentChapterFeedback.text || ""}
                maxLength={10000}
                onChange={(event) => updateSupervisorFeedback({ text: event.target.value })}
                onPaste={handleSupervisorFeedbackPaste}
                placeholder="Paste supervisor comments and corrections here. You can also paste an image into this box."
                aria-label={`Supervisor feedback for Chapter ${currentChapter}`}
              />
              <label className="form-label" htmlFor={`supervisor-feedback-images-${currentChapter}`}>
                Attach feedback images (PNG, JPEG, or WebP; up to 3)
              </label>
              <input
                id={`supervisor-feedback-images-${currentChapter}`}
                className="form-input file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                onChange={(event) => {
                  handleSupervisorImageFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              {currentFeedbackImages.length > 0 && (
                <div style={{ display: "grid", gap: "8px", marginTop: "10px" }}>
                  {currentFeedbackImages.map((image, index) => (
                    <div key={`${image.name}-${index}`} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <img
                        src={image.data}
                        alt={`Supervisor feedback ${index + 1}`}
                        style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "6px" }}
                      />
                      <span style={{ flex: 1, fontSize: "0.78rem", color: "var(--text-muted)", overflowWrap: "anywhere" }}>
                        {image.name}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={`Remove ${image.name}`}
                        onClick={() => updateSupervisorFeedback({
                          images: currentFeedbackImages.filter((_, imageIndex) => imageIndex !== index)
                        })}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {supervisorFeedbackError && <p className="form-error" role="alert">{supervisorFeedbackError}</p>}
              {currentChapterFeedback.applied && (
                <p className="visual-plan-note">These corrections were used in the accepted Chapter {currentChapter} revision.</p>
              )}
              {project.chapters[currentChapter]?.supervisorRevision?.feedbackBreakdown?.length > 0 && (
                <div style={{ marginTop: "12px" }}>
                  <strong style={{ display: "block", color: "var(--violet-200)", fontSize: "0.82rem", marginBottom: "8px" }}>
                    Last accepted revision breakdown ({project.chapters[currentChapter].supervisorRevision.date})
                  </strong>
                  <div style={{ display: "grid", gap: "8px" }}>
                    {project.chapters[currentChapter].supervisorRevision.feedbackBreakdown.map((item, index) => (
                      <div key={`${item.sourceId}-${index}`} className="note-item">
                        <strong style={{ display: "block", color: "#ffffff", fontSize: "0.8rem" }}>
                          {item.status === "addressed" ? "Addressed" : item.status === "partially_addressed" ? "Partially addressed" : "Needs clarification"}
                          {item.source ? ` · ${item.source}` : ""}
                        </strong>
                        <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: "0.78rem" }}>
                          Feedback: {item.correction}
                        </p>
                        <p style={{ margin: "4px 0 0", color: "#e2e8f0", fontSize: "0.78rem" }}>
                          Change made: {item.action}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                className="ai-tool-button"
                onClick={() => runAiAssist("supervisor-rewrite")}
                disabled={
                  isAiLoading ||
                  !editorText.trim() ||
                  !allowAiProcessing ||
                  pendingSupervisorDraft?.chapter === currentChapter ||
                  (!hasUnappliedSupervisorFeedback && !hasUnresolvedSupervisorNotes)
                }
              >
                {isAiLoading ? "Revising from supervisor feedback..." : `Revise Chapter ${currentChapter} with Feedback`}
              </button>
              {!allowAiProcessing && (
                <p className="visual-plan-note">Confirm Gemini processing in Project documents before requesting a revision.</p>
              )}
            </div>

            {/* Tool Action Buttons */}
            <div className="ai-tool-grid">
              <button
                className="ai-tool-button ai-generate-button"
                onClick={() => runAiAssist("generate")}
                disabled={isAiLoading || pendingSupervisorDraft?.chapter === currentChapter}
                style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)", padding: "12px", fontSize: "0.92rem", fontWeight: "700" }}
              >
                <span>✍️</span> {isAiLoading ? "Writing full chapter..." : `Write Full Chapter ${currentChapter} (about 1,800–2,400 words)`}
              </button>

              <button
                className="ai-tool-button"
                onClick={() => runAiAssist("expand")}
                disabled={isAiLoading || !editorText.trim() || pendingSupervisorDraft?.chapter === currentChapter}
                style={{ border: "1px solid rgba(16, 185, 129, 0.4)", background: "rgba(16, 185, 129, 0.12)", color: "#ffffff", fontWeight: "600" }}
              >
                <span>🚀</span> Expand & Deepen Chapter (Add Pages & Depth)
              </button>

              <textarea
                className="refinement-input"
                rows="2"
                value={refinementRequest}
                onChange={(e) => setRefinementRequest(e.target.value)}
                placeholder="Optional instructions: e.g. deepen theoretical framework, add empirical data table..."
                aria-label="Chapter custom instructions"
              />
              <button
                className="ai-tool-button"
                onClick={() => runAiAssist("refine")}
                disabled={isAiLoading || !editorText.trim() || !refinementRequest.trim() || pendingSupervisorDraft?.chapter === currentChapter}
              >
                <span>✨</span> Apply Custom Instructions
              </button>
            </div>

            {project.topicPlan?.title && (
              <div className="ai-card">
                <h4>Working topic plan</h4>
                    <p className="visual-plan-note">Draft topic suggestions are not evidence of approval or novelty. Edit them to reflect your department and supervisor&apos;s guidance; changes save with the project.</p>
                    <label className="form-label" htmlFor="topic-plan-status">Supervisor topic status (your record)</label>
                    <select id="topic-plan-status" className="form-select" value={project.topicPlan.supervisorApproval || "not_confirmed"} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, supervisorApproval: event.target.value } }))}>
                      <option value="not_confirmed">Not discussed / not confirmed</option>
                      <option value="under_review">Discussed; awaiting decision</option>
                      <option value="approved">I recorded this as approved</option>
                    </select>
                    <p className="visual-plan-note">This status is entered by you and is not verified by ProjectPilot.</p>
                <label className="form-label" htmlFor="topic-plan-problem">Problem to investigate</label>
                <textarea id="topic-plan-problem" className="refinement-input" rows="3" value={project.topicPlan.problemStatement || ""} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, problemStatement: event.target.value } }))} />
                <label className="form-label" htmlFor="topic-plan-aim">Research aim</label>
                <textarea id="topic-plan-aim" className="refinement-input" rows="2" value={project.topicPlan.aim || ""} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, aim: event.target.value } }))} />
                <label className="form-label" htmlFor="topic-plan-objectives">Objectives (one per line)</label>
                <textarea id="topic-plan-objectives" className="refinement-input" rows="4" value={(project.topicPlan.objectives || []).join("\n")} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, objectives: event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 5) } }))} />
                <label className="form-label" htmlFor="topic-plan-questions">Research questions (one per line)</label>
                <textarea id="topic-plan-questions" className="refinement-input" rows="4" value={(project.topicPlan.researchQuestions || []).join("\n")} onChange={(event) => setProject((current) => ({ ...current, topicPlan: { ...current.topicPlan, researchQuestions: event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 5) } }))} />
              </div>
            )}

            <div className="ai-card">
              <h4>Project type and findings</h4>
              <select
                className="form-select"
                value={project.projectType || "empirical"}
                onChange={(e) => setProjectType(e.target.value)}
                aria-label="Project type"
              >
                <option value="empirical">Empirical (data collected and analysed)</option>
                <option value="non-empirical">Non-empirical (design, review, theoretical)</option>
              </select>
              <textarea
                className="refinement-input"
                rows="4"
                value={project.findings || ""}
                onChange={(e) => setFindings(e.target.value)}
                placeholder={
                  (project.projectType || "empirical") === "empirical"
                    ? "Paste findings you actually collected or analyzed, such as participant counts, survey results, or statistical tests. If you have not collected results yet, leave this blank."
                    : "Paste actual system outputs, performance metrics, benchmark results, or test cases. Leave this blank if testing has not been completed."
                }
              />
              <p className="visual-plan-note" style={{ color: "var(--violet-200)", lineHeight: "1.4" }}>
                💡 Only include results you actually collected or analyzed. When results are missing, ProjectPilot should describe the planned method without presenting invented data as real findings.
              </p>
              <button className="btn btn-secondary btn-sm" onClick={buildOutlineFromGuideline} disabled={isOutlineLoading || !projectContext}>
                {isOutlineLoading
                  ? "Reading project documents..."
                  : projectContext?.guidelineProvided === false
                    ? "Build outline from project materials"
                    : "Build outline from guideline"}
              </button>
            </div>

            <div className="ai-card">
              <h4>Chapter 3 sample-size estimator</h4>
              <p className="visual-plan-note">
                Yamane uses n = N / (1 + N e²). Cochran uses Z²p(1−p) / e² with a finite-population correction. Estimates assume the selected method fits your study; confirm the method, sampling design, and assumptions with your department or supervisor.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginTop: "12px" }}>
                <label className="form-label" htmlFor="sampling-method">
                  Formula
                  <select
                    id="sampling-method"
                    className="form-select"
                    value={methodologySampling.method}
                    onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, method: event.target.value } }))}
                  >
                    <option value="yamane">Yamane (finite population)</option>
                    <option value="cochran">Cochran (finite population)</option>
                  </select>
                </label>
                <label className="form-label" htmlFor="sampling-population">
                  Population size
                  <input
                    id="sampling-population"
                    className="form-input"
                    type="number"
                    min="1"
                    max="1000000000"
                    step="1"
                    inputMode="numeric"
                    value={methodologySampling.population}
                    onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, population: event.target.value } }))}
                    placeholder="e.g. 1200"
                  />
                </label>
                <label className="form-label" htmlFor="sampling-margin-error">
                  Margin of error (%)
                  <input
                    id="sampling-margin-error"
                    className="form-input"
                    type="number"
                    min="1"
                    max="20"
                    step="0.5"
                    inputMode="decimal"
                    value={methodologySampling.marginError}
                    onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, marginError: event.target.value } }))}
                  />
                </label>
                {methodologySampling.method === "cochran" && (
                  <>
                    <label className="form-label" htmlFor="sampling-confidence">
                      Confidence level
                      <select
                        id="sampling-confidence"
                        className="form-select"
                        value={methodologySampling.confidence}
                        onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, confidence: event.target.value } }))}
                      >
                        <option value="90">90%</option>
                        <option value="95">95%</option>
                        <option value="99">99%</option>
                      </select>
                    </label>
                    <label className="form-label" htmlFor="sampling-proportion">
                      Estimated proportion (%)
                      <input
                        id="sampling-proportion"
                        className="form-input"
                        type="number"
                        min="1"
                        max="99"
                        step="1"
                        inputMode="numeric"
                        value={methodologySampling.proportion}
                        onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, proportion: event.target.value } }))}
                      />
                    </label>
                  </>
                )}
                <label className="form-label" htmlFor="sampling-response-rate">
                  Expected response rate (%)
                  <input
                    id="sampling-response-rate"
                    className="form-input"
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    inputMode="numeric"
                    value={methodologySampling.responseRate}
                    onChange={(event) => setProject((current) => ({ ...current, methodologySampling: { ...methodologySampling, responseRate: event.target.value } }))}
                  />
                </label>
              </div>
              {samplingEstimate ? (
                <div role="status" style={{ marginTop: "14px", padding: "14px", borderRadius: "10px", border: "1px solid rgba(16, 185, 129, 0.32)", background: "rgba(16, 185, 129, 0.08)" }}>
                  <strong style={{ color: "var(--emerald-400)" }}>Estimated sample: {samplingEstimate.sampleSize.toLocaleString()} participants</strong>
                  <p style={{ margin: "5px 0 0", color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                    Invite about {samplingEstimate.invitations.toLocaleString()} people at the entered response rate. {samplingEstimate.requiredInvitations > samplingEstimate.population ? "The estimate exceeds the population, so even inviting everyone may not reach the target sample at this response rate. " : ""}{samplingEstimate.method === "cochran" ? `Cochran finite-population correction; ${samplingEstimate.confidence}% confidence.` : "Yamane finite-population estimate."} This is a planning estimate, not evidence that participants were selected or data collected.
                  </p>
                </div>
              ) : (
                <p role="status" className="visual-plan-note" style={{ marginTop: "10px" }}>Enter a valid population size and assumptions to calculate an estimate.</p>
              )}
            </div>

            <div className="ai-card">
              <h4>Front matter and appendices</h4>
              <p className="visual-plan-note">
                Title page, declaration, certification, table of contents, lists of tables and figures, and references are generated automatically. 
                Use the candidate fields below to set your details, and load pre-formatted Nigerian sample templates for Dedication, Acknowledgements, and Abstract.
              </p>

              {/* Candidate & Project Metadata Live Editor */}
              <div style={{ background: "rgba(255,255,255,0.03)", padding: "14px", borderRadius: "var(--radius-sm)", border: "1px solid rgba(255,255,255,0.08)", marginBottom: "16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <h5 style={{ margin: 0, color: "var(--violet-300)", fontSize: "0.86rem", fontWeight: 600 }}>🎓 Candidate & Supervisor Information</h5>
                  <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>Pre-fills title page, declaration & certification</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div>
                    <label className="form-label" style={{ fontSize: "0.76rem" }}>Student Full Name</label>
                    <input
                      className="form-input"
                      style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                      placeholder="e.g. ADEDOKUN, Samuel Oluwaseun"
                      value={project.studentName || ""}
                      onChange={(e) => persistProject({ ...project, studentName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: "0.76rem" }}>Matriculation Number</label>
                    <input
                      className="form-input"
                      style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                      placeholder="e.g. 190408012 / UNILAG/2019/..."
                      value={project.matricNumber || ""}
                      onChange={(e) => persistProject({ ...project, matricNumber: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: "0.76rem" }}>Project Supervisor</label>
                    <input
                      className="form-input"
                      style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                      placeholder="e.g. Dr. A. B. Adeleke"
                      value={project.supervisor || ""}
                      onChange={(e) => persistProject({ ...project, supervisor: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: "0.76rem" }}>Department / Degree</label>
                    <input
                      className="form-input"
                      style={{ fontSize: "0.82rem", padding: "6px 10px" }}
                      placeholder="e.g. Computer Science"
                      value={project.department || ""}
                      onChange={(e) => persistProject({ ...project, department: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Dedication with Sample Button */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", marginBottom: "4px" }}>
                <label className="form-label" htmlFor="fm-dedication" style={{ margin: 0 }}>Dedication (short, optional)</label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                  onClick={() => setFrontMatter("dedication", getSampleDedication(project))}
                >
                  ⚡ Load Nigerian Dedication Sample
                </button>
              </div>
              <textarea
                id="fm-dedication"
                className="refinement-input"
                rows="3"
                value={project.frontMatter?.dedication || ""}
                onChange={(e) => setFrontMatter("dedication", e.target.value)}
                placeholder="Dedicate your work to God, family, or mentors..."
              />

              {/* Acknowledgements with Sample Button */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px", marginBottom: "4px" }}>
                <label className="form-label" htmlFor="fm-ack" style={{ margin: 0 }}>Acknowledgements (one page maximum)</label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                  onClick={() => setFrontMatter("acknowledgements", getSampleAcknowledgements(project))}
                >
                  ⚡ Load Nigerian Acknowledgements Sample
                </button>
              </div>
              <textarea
                id="fm-ack"
                className="refinement-input"
                rows="4"
                value={project.frontMatter?.acknowledgements || ""}
                onChange={(e) => setFrontMatter("acknowledgements", e.target.value)}
                placeholder="Acknowledge God, your supervisor, department, family, and colleagues..."
              />

              {/* Abstract with Sample and AI Drafting Buttons */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px", marginBottom: "4px" }}>
                <label className="form-label" htmlFor="fm-abstract" style={{ margin: 0 }}>Abstract (150&ndash;300 words)</label>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                    onClick={() => setFrontMatter("abstract", getSampleAbstract(project))}
                  >
                    ⚡ Load Academic Abstract Sample
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                    onClick={generateAbstract}
                    disabled={isAbstractLoading}
                  >
                    {isAbstractLoading ? "Drafting with AI..." : "✨ Draft from Chapters (AI)"}
                  </button>
                </div>
              </div>
              <textarea
                id="fm-abstract"
                className="refinement-input"
                rows="6"
                value={project.frontMatter?.abstract || ""}
                onChange={(e) => setFrontMatter("abstract", e.target.value)}
                placeholder="Comprehensive academic abstract: background, methodology, empirical findings, and recommendations..."
              />

              <label className="form-label" htmlFor="fm-abbr" style={{ marginTop: "14px" }}>List of abbreviations (optional)</label>
              <textarea id="fm-abbr" className="refinement-input" rows="3" value={project.frontMatter?.abbreviations || ""} onChange={(e) => setFrontMatter("abbreviations", e.target.value)} />
              
              <label className="form-label" htmlFor="appendices" style={{ marginTop: "14px" }}>Appendices (questionnaires, raw data, letters, code; start each with &ldquo;Appendix A&rdquo;)</label>
              <textarea id="appendices" className="refinement-input" rows="4" value={project.appendices || ""} onChange={(e) => persistProject({ ...project, appendices: e.target.value })} />
            </div>

            <div className="ai-card">
              <h4>Related document suggestions</h4>
              <p className="visual-plan-note">
                Find scholarly works related to this project, the current chapter, and uploaded source filenames. Only these topic terms are sent to OpenAlex; document contents are not. Suggestions are never added automatically.
              </p>
              <button
                type="button"
                className="ai-tool-button"
                onClick={suggestRelatedSources}
                disabled={!projectContext || isSuggestingSources}
              >
                {isSuggestingSources ? "Finding related works..." : "Suggest related documents"}
              </button>
              {!projectContext && (
                <p className="visual-plan-note">Upload project documents to get suggestions based on your materials.</p>
              )}
              {relatedSourceError && <p className="form-error" role="alert">{relatedSourceError}</p>}
              {relatedSourceResults.map((work) => {
                const isAdded = approvedReferences.some((reference) => reference.doi === work.doi);
                return (
                  <div className="visual-plan-item" key={work.doi}>
                    <strong>{work.title}</strong>
                    <span>{formatReference(work, project.citationStyle)}</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => addReference(work)}
                      disabled={isAdded}
                    >
                      {isAdded ? "Added to references" : "Add to references"}
                    </button>
                  </div>
                );
              })}
              <p className="visual-plan-note">
                Adding a work saves its citation and abstract to project references for chapter-writing context; its full text is not downloaded.
              </p>
            </div>

            <div className="ai-card">
              <h4>Scholarly sources</h4>
              <p className="visual-plan-note">Search a public scholarly index (OpenAlex). Only works you add are cited and listed in your references. Check each one before relying on it.</p>
              <form onSubmit={searchSources} style={{ display: "flex", gap: "8px" }}>
                <input
                  className="form-input"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="Topic keywords"
                  aria-label="Search scholarly sources"
                  minLength={3}
                  required
                />
                <button className="btn btn-secondary btn-sm" type="submit" disabled={isSearchingSources}>
                  {isSearchingSources ? "Searching..." : "Search"}
                </button>
              </form>
              {sourceSearchError && <p className="form-error" role="alert">{sourceSearchError}</p>}
              {sourceResults.map((work) => (
                <div className="visual-plan-item" key={work.doi}>
                  <strong>{work.title}</strong>
                  <span>{formatReference(work, project.citationStyle)}</span>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => addReference(work)}
                    disabled={approvedReferences.some((reference) => reference.doi === work.doi)}
                  >
                    {approvedReferences.some((reference) => reference.doi === work.doi) ? "Added" : "Add to references"}
                  </button>
                </div>
              ))}
              {approvedReferences.length > 0 && (
                <>
                  <h4 style={{ marginTop: "12px" }}>Approved references ({approvedReferences.length})</h4>
                  {approvedReferences.map((reference) => (
                    <div className="visual-plan-item" key={reference.doi}>
                      <span>{formatReference(reference, project.citationStyle)}</span>
                      <button className="btn btn-ghost btn-sm" onClick={() => removeReference(reference.doi)}>Remove</button>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="ai-card document-context-card">
              <h4>Project documents</h4>
              {projectContext ? (
                <>
                  <p>{projectContext.guidelineName} + {projectContext.sources.length} source document(s)</p>
                  <label className="consent-label">
                    <input
                      type="checkbox"
                      checked={allowAiProcessing}
                      onChange={(e) => setAllowAiProcessing(e.target.checked)}
                    />
                    Send uploaded chapters, project documents, supervisor feedback text or images, or derived visual prompts to Gemini for writing, refinement, or image generation. Google usage limits and charges may apply.
                  </label>
                </>
              ) : (
                <p>No project documents uploaded. Start a new project or import Chapters 1-3 and supporting documents to enable chapter writing.</p>
              )}
            </div>

            {/* AI Output Result Box */}
            <div className="ai-card" style={{ minHeight: "140px" }}>
              <h4>Draft status</h4>
              {isAiLoading ? (
                <div className="generation-progress-pipeline">
                  <div className="pipeline-header">
                    <div className="pipeline-title">
                      <span className="pulse-dot"></span>
                      <strong>Generating Chapter {currentChapter}...</strong>
                    </div>
                    <div className="pipeline-timer">⏱️ {elapsedSeconds}s elapsed</div>
                  </div>
                  
                  <p className="pipeline-wait-note">The complete draft appears when Gemini finishes. It is sized for a faster first draft; the flowchart is added afterward.</p>
                  <div className="pipeline-bar-wrap">
                    <div 
                      className="pipeline-bar-fill" 
                      style={{ 
                        width: `${Math.min(95, Math.max(12, elapsedSeconds * 4))}%` 
                      }} 
                    />
                  </div>

                  <div className="pipeline-steps">
                    <div className="pipeline-step active">
                      <span className="step-icon">●</span>
                      <span>Generating the complete chapter. Its text appears here when the response is ready.</span>
                    </div>
                  </div>
                  
                  <div className="pipeline-footer-info">
                    <span>Engine: <code>{keysStatus?.model || "gemini-3.5-flash"}</code></span>
                    <span>Failover Pool: <strong>{keysStatus?.totalKeys || 3} Keys Active</strong></span>
                  </div>
                </div>
              ) : aiFeedback ? (
                <div style={{ fontSize: "0.85rem", color: "#e2e8f0", lineHeight: "1.6", whiteSpace: "pre-line" }}>
                  {aiFeedback}
                </div>
              ) : (
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontStyle: "italic" }}>
                  Choose Write Chapter to create a source-grounded draft, or enter feedback and choose Refine Current Draft.
                </p>
              )}
              {pendingSupervisorDraft?.chapter === currentChapter && (
                <div style={{ marginTop: "16px" }}>
                  <h4>Revised Chapter {currentChapter} preview</h4>
                  <p className="visual-plan-note">
                    Review this version before applying it. Your existing chapter has not been replaced.
                  </p>
                  <h5 style={{ margin: "12px 0 8px", color: "var(--violet-200)" }}>Supervisor feedback breakdown</h5>
                  <div style={{ display: "grid", gap: "8px", marginBottom: "12px" }}>
                    {pendingSupervisorDraft.feedbackBreakdown.map((item, index) => (
                      <div key={`${item.sourceId}-${index}`} className="note-item">
                        <strong style={{ display: "block", color: "#ffffff", fontSize: "0.82rem" }}>
                          {item.status === "addressed" ? "Addressed" : item.status === "partially_addressed" ? "Partially addressed" : "Needs clarification"}
                          {item.source ? ` · ${item.source}` : ""}
                        </strong>
                        <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                          Feedback: {item.correction}
                        </p>
                        <p style={{ margin: "4px 0 0", color: "#e2e8f0", fontSize: "0.8rem" }}>
                          Change made: {item.action}
                        </p>
                      </div>
                    ))}
                  </div>
                  {pendingSupervisorDraft.feedbackBreakdown.some((item) => item.status !== "addressed") && (
                    <p className="form-error" role="alert">
                      Some feedback could not be fully applied. Review these items and clarify them before accepting the revision if needed.
                    </p>
                  )}
                  <textarea
                    className="refinement-input"
                    rows="12"
                    value={pendingSupervisorDraft.content}
                    readOnly
                    aria-label={`Revised Chapter ${currentChapter} preview`}
                  />
                  <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={applySupervisorDraft} disabled={isAiLoading}>
                      Apply revised chapter
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={isAiLoading}
                      onClick={() => {
                        setPendingSupervisorDraft(null);
                        setAiFeedback("Revision discarded. Your existing chapter remains unchanged.");
                      }}
                    >
                      Discard revision
                    </button>
                  </div>
                </div>
              )}
            </div>

            {(visualPlan.length > 0 || diagramCode) && (
              <div className="ai-card">
                <h4>Visuals to review</h4>
                <p className="visual-plan-note">AI-suggested figures based on the chapter. Confirm accuracy and add required source notes before submission.</p>
                {visualPlan.map((visual, index) => (
                  <div className="visual-plan-item" key={`${visual.title}-${index}`}>
                    <strong>{visual.title}</strong>
                    <span>{visual.placement}</span>
                    <span>{visual.caption}</span>
                    {visual.imagePrompt && <small>Image prompt: {visual.imagePrompt}</small>}
                    {visual.imagePrompt && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => generateImage(visual, index)}
                        disabled={imageLoadingIndex === index || !allowAiProcessing}
                      >
                        {imageLoadingIndex === index ? "Generating image..." : "Generate image"}
                      </button>
                    )}
                    {generatedImages[index] && (
                      <>
                        <img className="generated-project-image" src={generatedImages[index]} alt={visual.title} />
                        <a
                          className="btn btn-secondary btn-sm"
                          href={generatedImages[index]}
                          download={`${visual.title.replace(/[^a-z0-9]+/gi, "_")}.png`}
                        >
                          Download image
                        </a>
                      </>
                    )}
                  </div>
                ))}
                {diagramCode && (
                  <div style={{ marginTop: "14px", padding: "14px", background: "rgba(15, 23, 42, 0.75)", border: "1px solid rgba(139, 92, 246, 0.3)", borderRadius: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <strong style={{ fontSize: "0.88rem", color: "#ffffff" }}>📊 Chapter Flowchart</strong>
                      <span style={{ fontSize: "0.7rem", padding: "2px 6px", borderRadius: "4px", background: "rgba(56, 189, 248, 0.2)", color: "#38bdf8", fontWeight: 600 }}>
                        Live SVG
                      </span>
                    </div>
                    <div style={{ background: "#ffffff", borderRadius: "6px", padding: "10px", maxHeight: "220px", overflow: "auto", display: "flex", justifyContent: "center", marginBottom: "10px" }}>
                      <MermaidDiagram code={diagramCode} id={`sidebar-ch${currentChapter}`} />
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button className="btn btn-secondary btn-sm" onClick={handleDownloadDiagramSvg} style={{ flex: 1, fontSize: "0.78rem" }}>
                        💾 SVG
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => openDiagramStudioModal(diagramCode, `Figure ${currentChapter}.1: Methodological Framework`)} style={{ flex: 1, fontSize: "0.78rem" }}>
                        ✏️ Edit
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={handleRegenerateChapterFlowchart} title="Reset to standard template" style={{ fontSize: "0.78rem" }}>
                        🔄
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* In-Text Citations Reference Helper */}
            <div className="ai-card">
              <h4>Source policy</h4>
              <p className="visual-plan-note">The chapter writer uses earlier chapters and uploaded project sources to maintain continuity. Review generated content, citations, and any missing evidence with your supervisor.</p>
            </div>
          </aside>
        </main>
      )}

      {/* ========================================================
          PROJECT CREATION WIZARD MODAL
         ======================================================== */}
      {isNewProjectModalOpen && (
        <div className="modal-overlay project-setup-overlay" onClick={() => setIsNewProjectModalOpen(false)}>
          <div className="modal-card project-setup-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: "700", color: "#ffffff" }}>
                  {projectSetupMode === "continue" ? "Continue an Existing Project" : "New Academic Project Setup"}
                </h3>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "2px" }}>
                  {projectSetupMode === "continue"
                    ? "Import your first three chapters and the documents that supported your research."
                    : "Provide your academic details to configure your project workspace."}
                </p>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ fontSize: "1.2rem", padding: "4px 8px" }}
                onClick={() => setIsNewProjectModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProject}>
              <div role="group" aria-label="Project setup type" style={{ display: "flex", gap: "8px", padding: "16px 24px 0" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${projectSetupMode === "new" ? "btn-primary" : "btn-secondary"}`}
                  aria-pressed={projectSetupMode === "new"}
                  onClick={() => {
                    setProjectSetupMode("new");
                    setFormError("");
                  }}
                >
                  Start a new project
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${projectSetupMode === "continue" ? "btn-primary" : "btn-secondary"}`}
                  aria-pressed={projectSetupMode === "continue"}
                  onClick={() => {
                    setProjectSetupMode("continue");
                    setFormError("");
                  }}
                >
                  Continue an existing project
                </button>
              </div>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Degree Level & Program (required)</label>
                  <select
                    className="form-select"
                    value={newDegree}
                    onChange={(e) => { setNewDegree(e.target.value); resetTopicSuggestions(); }}
                    required
                  >
                    <option value="B.Sc. Final Year Project">Undergraduate (B.Sc / B.Tech / B.A)</option>
                    <option value="HND Final Year Capstone">Polytechnic Higher National Diploma (HND)</option>
                    <option value="M.Sc. Master's Dissertation">Master&apos;s Dissertation (M.Sc / MBA / M.Ed)</option>
                    <option value="Ph.D. Doctoral Thesis">Doctoral Dissertation (Ph.D)</option>
                  </select>
                </div>

                <div className="project-details-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div className="form-group">
                    <label className="form-label">Academic Department (required)</label>
                    <input
                      className="form-input"
                      value={newDept}
                      onChange={(e) => { setNewDept(e.target.value); resetTopicSuggestions(); }}
                      placeholder="e.g. Computer Science, Accounting"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">University / Institution (required)</label>
                    <input
                      className="form-input"
                      value={newInstitution}
                      onChange={(e) => { setNewInstitution(e.target.value); resetTopicSuggestions(); }}
                      placeholder="e.g. UNILAG, UI, OAU, UNN, Covenant"
                      required
                    />
                  </div>
                </div>

                <div className="student-details-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="student-name">
                      Student name ({projectSetupMode === "new" ? "required" : "optional"})
                    </label>
                    <input
                      id="student-name"
                      className="form-input"
                      value={newStudentName}
                      onChange={(e) => setNewStudentName(e.target.value)}
                      required={projectSetupMode === "new"}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="student-matric">
                      Matric number ({projectSetupMode === "new" ? "required" : "optional"})
                    </label>
                    <input
                      id="student-matric"
                      className="form-input"
                      value={newMatricNumber}
                      onChange={(e) => setNewMatricNumber(e.target.value)}
                      required={projectSetupMode === "new"}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="student-faculty">
                      Faculty ({projectSetupMode === "new" ? "required" : "optional"})
                    </label>
                    <input
                      id="student-faculty"
                      className="form-input"
                      value={newFaculty}
                      onChange={(e) => setNewFaculty(e.target.value)}
                      required={projectSetupMode === "new"}
                    />
                  </div>
                </div>

                {projectSetupMode === "new" && (
                  <section className="ai-card" aria-labelledby="topic-assistant-title">
                    <h4 id="topic-assistant-title">Topic ideas (optional)</h4>
                    <p className="upload-help">Describe an area you care about. You will get draft topic options with problem statements, aims, objectives, research questions, and checks to discuss with your supervisor. Suggestions are not confirmed as novel, approved, or feasible.</p>
                    <label className="form-label" htmlFor="topic-interest">Research interest</label>
                    <textarea
                      id="topic-interest"
                      className="form-textarea"
                      rows="3"
                      maxLength={1200}
                      value={newTopicInterest}
                      onChange={(event) => { setNewTopicInterest(event.target.value); resetTopicSuggestions(); }}
                      placeholder="e.g. How mobile banking affects access to savings for small businesses in my state"
                    />
                    <label className="consent-label" style={{ margin: "10px 0" }}>
                      <input type="checkbox" checked={topicConsent} onChange={(event) => setTopicConsent(event.target.checked)} />
                      Send my degree, department, institution, and research interest to the AI service to generate topic ideas.
                    </label>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={generateTopicIdeas} disabled={topicIdeasLoading || !topicConsent || newTopicInterest.trim().length < 8}>
                      {topicIdeasLoading ? "Generating topic ideas..." : "Suggest 3 topic ideas"}
                    </button>
                    {!accountUser && <p className="upload-help" style={{ marginTop: "8px" }}>Sign in or create an account before requesting AI suggestions.</p>}
                    {topicAssistError && <p className="form-error" role="alert">{topicAssistError}</p>}
                    {topicIdeas.length > 0 && (
                      <div style={{ display: "grid", gap: "10px", marginTop: "14px" }}>
                        {topicIdeas.map((idea, index) => {
                          const selected = selectedTopicIdea?.title === idea.title;
                          return (
                            <article key={`${idea.title}-${index}`} style={{ padding: "14px", border: `1px solid ${selected ? "rgba(16, 185, 129, 0.55)" : "rgba(148, 163, 184, 0.2)"}`, borderRadius: "10px", background: "rgba(15, 23, 42, 0.45)" }}>
                              <h5 style={{ margin: "0 0 8px", color: "#fff" }}>{idea.title}</h5>
                              <p style={{ margin: "4px 0", color: "var(--text-secondary)", fontSize: "0.82rem" }}><strong>Problem to investigate:</strong> {idea.problemStatement}</p>
                              <p style={{ margin: "4px 0", color: "var(--text-secondary)", fontSize: "0.82rem" }}><strong>Aim:</strong> {idea.aim}</p>
                              <details style={{ marginTop: "8px", color: "var(--text-muted)", fontSize: "0.82rem" }}>
                                <summary>Objectives, questions, and feasibility checks</summary>
                                <strong>Objectives</strong><ul>{idea.objectives.map((item, itemIndex) => <li key={`objective-${itemIndex}`}>{item}</li>)}</ul>
                                <strong>Research questions</strong><ul>{idea.researchQuestions.map((item, itemIndex) => <li key={`question-${itemIndex}`}>{item}</li>)}</ul>
                                <strong>Confirm with your supervisor</strong><ul>{idea.feasibilityChecks.map((item, itemIndex) => <li key={`check-${itemIndex}`}>{item}</li>)}</ul>
                              </details>
                              <button
                                type="button"
                                className={`btn btn-sm ${selected ? "btn-secondary" : "btn-primary"}`}
                                style={{ marginTop: "10px" }}
                                aria-pressed={selected}
                                onClick={() => { setSelectedTopicIdea(idea); setNewTitle(idea.title); }}
                              >
                                {selected ? "Selected for project" : "Use this draft topic"}
                              </button>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                <div className="student-details-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="project-supervisor">Supervisor (optional)</label>
                    <input id="project-supervisor" className="form-input" value={newSupervisor} onChange={(e) => setNewSupervisor(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="project-target-date">
                      Target submission date ({projectSetupMode === "new" ? "required" : "optional"})
                    </label>
                    <input
                      id="project-target-date"
                      className="form-input"
                      type="date"
                      value={newTargetDate}
                      onChange={(e) => setNewTargetDate(e.target.value)}
                      required={projectSetupMode === "new"}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Working Project Topic / Title (required)</label>
                  <textarea
                    className="form-textarea"
                    rows="3"
                    value={newTitle}
                    onChange={(e) => { setNewTitle(e.target.value); if (e.target.value !== selectedTopicIdea?.title) setSelectedTopicIdea(null); }}
                    placeholder="e.g. Design and Implementation of an AI-Powered Fraud Detection System for Nigerian FinTech Startups"
                    required
                  />
                </div>

                {projectSetupMode === "continue" && (
                  <div className="form-group document-upload-group">
                    <label className="form-label">Upload your existing chapters (required)</label>
                    <p className="upload-help">Choose one file for each chapter. ProjectPilot will import these into Chapters 1-3 and use them to keep the remaining chapters consistent. Use text-readable/searchable PDFs, DOCX, TXT, or Markdown files; scanned image-only PDFs are not supported. Maximum 4 MB per file.</p>
                    {[1, 2, 3].map((chapterNumber, index) => (
                      <div className="form-group" key={chapterNumber}>
                        <label className="form-label" htmlFor={`existing-chapter-${chapterNumber}`}>Chapter {chapterNumber}</label>
                        <input
                          id={`existing-chapter-${chapterNumber}`}
                          className="form-input file-input"
                          type="file"
                          accept=".pdf,.docx,.txt,.md"
                          required
                          onChange={(event) => handleChapterFileChange(index, event)}
                        />
                        {chapterFiles[index] && <span className="selected-file">{chapterFiles[index].name}</span>}
                      </div>
                    ))}
                  </div>
                )}

                <div className="form-group document-upload-group">
                  <label className="form-label" htmlFor="department-guideline">
                    Department / university project guideline ({projectSetupMode === "continue" ? "optional" : "required"})
                  </label>
                  <p className="upload-help">
                    {projectSetupMode === "continue"
                      ? "If available, upload the guideline so the remaining chapters match your department's requirements. Without one, the outline follows your imported chapters and the selected chapter structure."
                      : "Upload the document that specifies your required chapter structure and formatting. This is separate from your 3 project documents."}
                    {" "}Use a text-readable/searchable PDF, DOCX, TXT, or Markdown file; scanned image-only PDFs are not supported. Maximum 4 MB per file.
                  </p>
                  <input
                    id="department-guideline"
                    className="form-input file-input"
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    required={projectSetupMode === "new"}
                    onChange={(e) => setGuidelineFile(e.target.files?.[0] || null)}
                  />
                  {guidelineFile && <span className="selected-file">{guidelineFile.name}</span>}
                </div>

                <div className="form-group document-upload-group">
                  <label className="form-label" htmlFor="project-sources">
                    {projectSetupMode === "continue"
                      ? "Documents that supported the writing (at least one required)"
                      : "Documents related to your project (at least one required)"}
                  </label>
                  <p className="upload-help">
                    {projectSetupMode === "continue"
                      ? "Upload the proposal, research materials, reports, dataset, or other documents used to write the first chapters. ProjectPilot will use these with Chapters 1-3 when drafting the remaining chapters."
                      : "Choose useful sources, such as your proposal, approved topic, research materials, report, or dataset."}
                    {" "}Choose up to 3. Only material from these files may be cited. Use text-readable/searchable PDFs, DOCX, TXT, or Markdown; scanned image-only PDFs are not supported. Maximum 4 MB per file.
                  </p>
                  <input
                    id="project-sources"
                    className="form-input file-input"
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    multiple
                    required
                    onChange={handleSourceFilesChange}
                  />
                  {sourceFiles.length > 0 && (
                    <ul className="selected-file-list">
                      {sourceFiles.map((file) => <li key={`${file.name}-${file.lastModified}`}>{file.name}</li>)}
                    </ul>
                  )}
                </div>

                {formError && <p className="form-error" role="alert">{formError}</p>}

                <div className="form-group">
                  <label className="form-label" htmlFor="chapter-structure">
                    {projectSetupMode === "continue" ? "Structure for remaining chapters (required)" : "Chapter structure (required)"}
                  </label>
                  <select id="chapter-structure" className="form-select" value={newStructure} onChange={(e) => setNewStructure(e.target.value)} required>
                    {Object.entries(CHAPTER_STRUCTURES).map(([key, structure]) => (
                      <option key={key} value={key}>{structure.label}</option>
                    ))}
                  </select>
                  <p className="upload-help">
                    {projectSetupMode === "continue"
                      ? "This structure is used for chapters after the three you import. Your uploaded department guideline takes priority."
                      : "This is the common Nigerian format. Use &ldquo;Build outline from guideline&rdquo; in the studio to match your department handbook, which always takes priority."}
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label">Required Citation & Formatting Style</label>
                  <select
                    className="form-select"
                    value={newCitation}
                    onChange={(e) => setNewCitation(e.target.value)}
                    required
                  >
                    <option value="APA 7th Edition">APA 7th Edition (Standard for Sciences & Social Sciences)</option>
                    <option value="Harvard Referencing">Harvard Referencing System</option>
                    <option value="IEEE Format">IEEE Format (Engineering & Computer Science)</option>
                    <option value="MLA 9th Edition">MLA 9th Edition (Humanities & Literature)</option>
                    <option value="Chicago Manual of Style">Chicago Manual of Style (17th Ed)</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsNewProjectModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isAiLoading}>
                  {isAiLoading
                    ? "Reading project documents..."
                    : projectSetupMode === "continue"
                      ? "Import Chapters 1-3 & Continue →"
                      : "Launch Chapter Workspace →"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          VISUAL STUDIO (GENERATE, EDIT, DOWNLOAD, INSERT)
         ======================================================== */}
      {isVisualStudioOpen && (
        <div className="modal-backdrop" onClick={() => setIsVisualStudioOpen(false)}>
          <div className="modal-card" style={{ maxWidth: "1000px", maxHeight: "92vh", overflowY: "auto" }} onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-violet" style={{ marginBottom: "6px" }}>Tables & Diagrams</span>
                <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>Visual Studio</h3>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "3px" }}>
                  Describe what you need, review the result, then download it or insert it into a chapter.
                </p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setIsVisualStudioOpen(false)} aria-label="Close visual studio">✕</button>
            </div>

            <div className="modal-body">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="visual-kind">Visual type</label>
                  <select
                    id="visual-kind"
                    className="form-select"
                    value={visualKind}
                    onChange={(event) => {
                      setVisualKind(event.target.value);
                      setVisualError("");
                    }}
                  >
                    <option value="table">Academic table</option>
                    <option value="flowchart">Process flowchart</option>
                    <option value="diagram">Other Mermaid diagram</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="visual-target-chapter">Insert into chapter</label>
                  <select
                    id="visual-target-chapter"
                    className="form-select"
                    value={visualTargetChapter}
                    onChange={(event) => {
                      setVisualTargetChapter(event.target.value);
                      setVisualTargetHeading("");
                      if (event.target.value !== String(currentChapter) && visualInsertPosition === "cursor") {
                        setVisualInsertPosition("end");
                      }
                    }}
                  >
                    {Object.entries(project.chapters || {}).map(([chapterNumber, chapter]) => (
                      <option key={chapterNumber} value={chapterNumber}>
                        Chapter {chapterNumber}: {chapter.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visual-description">
                  What should the {visualKind === "table" ? "table" : visualKind === "flowchart" ? "flowchart" : "diagram"} show?
                </label>
                <textarea
                  id="visual-description"
                  className="form-textarea"
                  rows="3"
                  maxLength={6000}
                  value={visualDescription}
                  onChange={(event) => setVisualDescription(event.target.value)}
                  placeholder={visualKind === "table"
                    ? "Describe the table's purpose, columns, categories, and how the supplied figures should be organized."
                    : "Describe the steps or components and how they connect. Include the order and any decision branches you want shown."}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visual-supplied-data">
                  {visualKind === "table" ? "Your actual data or table values (optional)" : "Exact labels, steps, and relationships (optional)"}
                </label>
                <textarea
                  id="visual-supplied-data"
                  className="form-textarea"
                  rows="3"
                  maxLength={12000}
                  value={visualSuppliedData}
                  onChange={(event) => setVisualSuppliedData(event.target.value)}
                  placeholder={visualKind === "table"
                    ? "Paste the real results you want shown. Missing values will be marked “Not provided”; the generator will not invent statistics."
                    : "List only the steps and relationships that should appear. Missing details will be flagged for review."}
                />
              </div>

              <label className="consent-label" style={{ marginBottom: "14px" }}>
                <input
                  type="checkbox"
                  checked={allowAiProcessing}
                  onChange={(event) => setAllowAiProcessing(event.target.checked)}
                />
                Send this description and any supplied details to Gemini to generate the visual.
              </label>

              {visualError && <p className="form-error" role="alert">{visualError}</p>}

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
                <button className="btn btn-primary btn-sm" onClick={handleGenerateVisual} disabled={visualGenerating}>
                  {visualGenerating ? "Generating visual..." : "Generate preview"}
                </button>
                <button className="btn btn-secondary btn-sm" onClick={handleDownloadVisual}>
                  Download {visualKind === "table" ? "CSV" : "SVG"}
                </button>
                {visualKind === "table" ? (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setIsVisualStudioOpen(false);
                      setIsTableModalOpen(true);
                    }}
                  >
                    Open manual table editor
                  </button>
                ) : (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setIsVisualStudioOpen(false);
                      setIsDiagramModalOpen(true);
                    }}
                  >
                    Open manual diagram editor
                  </button>
                )}
              </div>

              {visualKind === "table" ? (
                <>
                  <div className="form-group">
                    <label className="form-label" htmlFor="visual-table-caption">Table caption</label>
                    <input
                      id="visual-table-caption"
                      className="form-input"
                      value={tableCaption}
                      onChange={(event) => setTableCaption(event.target.value)}
                    />
                  </div>
                  <div className="table-builder-grid-wrap">
                    <table className="table-builder-table">
                      <thead>
                        <tr>
                          {tableHeaders.map((header, columnIndex) => (
                            <th key={`visual-header-${columnIndex}`}>
                              <input
                                aria-label={`Table column ${columnIndex + 1} heading`}
                                value={header}
                                onChange={(event) => setTableHeaders((current) =>
                                  current.map((value, index) => index === columnIndex ? event.target.value : value)
                                )}
                              />
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tableRowsData.map((row, rowIndex) => (
                          <tr key={`visual-row-${rowIndex}`}>
                            {tableHeaders.map((_, columnIndex) => (
                              <td key={`visual-cell-${rowIndex}-${columnIndex}`}>
                                <input
                                  aria-label={`Table row ${rowIndex + 1}, column ${columnIndex + 1}`}
                                  value={row[columnIndex] || ""}
                                  onChange={(event) => setTableRowsData((current) =>
                                    current.map((currentRow, index) =>
                                      index === rowIndex
                                        ? tableHeaders.map((__, cellIndex) => cellIndex === columnIndex ? event.target.value : currentRow[cellIndex] || "")
                                        : currentRow
                                    )
                                  )}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: "10px" }}
                    onClick={() => setTableRowsData((current) => [...current, new Array(tableHeaders.length).fill("")])}
                  >
                    + Add row
                  </button>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label" htmlFor="visual-diagram-caption">Diagram caption</label>
                    <input
                      id="visual-diagram-caption"
                      className="form-input"
                      value={diagramModalCaption}
                      onChange={(event) => setDiagramModalCaption(event.target.value)}
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="visual-mermaid-code">Mermaid definition (editable)</label>
                      <textarea
                        id="visual-mermaid-code"
                        className="form-input"
                        style={{ fontFamily: "var(--font-mono)", minHeight: "260px", resize: "vertical" }}
                        value={diagramModalCode}
                        onChange={(event) => setDiagramModalCode(event.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <span className="form-label">Live preview</span>
                      <div
                        ref={visualPreviewRef}
                        className="diagram-preview"
                        style={{ minHeight: "260px", overflow: "auto", display: "flex", alignItems: "center", justifyContent: "center" }}
                        aria-label="Generated diagram preview"
                      />
                      {visualPreviewError && <p className="form-error" role="alert">{visualPreviewError}</p>}
                    </div>
                  </div>
                </>
              )}

              {visualNotes && (
                <p className="upload-help" role="status" style={{ marginTop: "12px" }}>
                  Review note: {visualNotes}
                </p>
              )}

              <div className="form-group" style={{ marginTop: "20px" }}>
                <label className="form-label" htmlFor="visual-insert-position">Where should it go?</label>
                <select
                  id="visual-insert-position"
                  className="form-select"
                  value={visualInsertPosition}
                  onChange={(event) => {
                    setVisualInsertPosition(event.target.value);
                    setVisualTargetHeading("");
                  }}
                >
                  <option value="cursor" disabled={visualTargetChapter !== String(currentChapter)}>At the editor cursor in the current chapter</option>
                  <option value="section">After a section heading in the selected chapter</option>
                  <option value="end">At the end of the selected chapter</option>
                </select>
              </div>
              {visualInsertPosition === "section" && (
                <div className="form-group">
                  <label className="form-label" htmlFor="visual-target-heading">Section heading</label>
                  <select
                    id="visual-target-heading"
                    className="form-select"
                    value={visualTargetHeading}
                    onChange={(event) => setVisualTargetHeading(event.target.value)}
                  >
                    <option value="">Choose a heading</option>
                    {getSectionHeadings(project.chapters[Number(visualTargetChapter)]?.content || "").map((heading, index) => (
                      <option key={`${heading}-${index}`} value={heading}>{heading}</option>
                    ))}
                  </select>
                  {!getSectionHeadings(project.chapters[Number(visualTargetChapter)]?.content || "").length && (
                    <p className="upload-help">This chapter has no numbered section headings yet. Add one, or insert the visual at the chapter end.</p>
                  )}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setIsVisualStudioOpen(false)}>Close</button>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleInsertVisualIntoProject}
                disabled={visualKind === "table" ? tableHeaders.length < 2 || tableRowsData.length === 0 : !diagramModalCode.trim()}
              >
                Insert into Chapter {visualTargetChapter}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: INTERACTIVE TABLE BUILDER
         ======================================================== */}
      {isTableModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsTableModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: "780px" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-cyan" style={{ marginBottom: "6px" }}>APA 7th Format</span>
                <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>
                  Interactive Table Builder
                </h3>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setIsTableModalOpen(false)}>✕</button>
            </div>

            <div className="modal-body">
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Design and populate your academic table. It will be inserted into your chapter and formatted as a genuine Word table upon export.
              </p>
              <p className="upload-help" role="note">
                Presets provide column headings only. Enter values from your actual project data; use “Not provided” when a value is unavailable.
              </p>
              {tableError && <p className="form-error" role="alert">{tableError}</p>}

              <div className="form-group">
                <label className="form-label">Table Title / Caption</label>
                <input
                  className="form-input"
                  value={tableCaption}
                  onChange={(e) => setTableCaption(e.target.value)}
                  placeholder="e.g. Table 4.1: Demographic Characteristics of Respondents"
                />
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "16px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: "600" }}>Presets:</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("demographic")}>
                  Demographics
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("evaluation")}>
                  Model Evaluation
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("specs")}>
                  System Specs
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyTablePreset("custom")}>
                  Reset Blank
                </button>
              </div>

              <div className="table-builder-grid-wrap">
                <table className="table-builder-table">
                  <thead>
                    <tr>
                      {tableHeaders.map((header, colIdx) => (
                        <th key={colIdx}>
                          <input
                            value={header}
                            onChange={(e) => {
                              const updated = [...tableHeaders];
                              updated[colIdx] = e.target.value;
                              setTableHeaders(updated);
                            }}
                            placeholder={`Header ${colIdx + 1}`}
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableRowsData.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        {row.map((cell, colIdx) => (
                          <td key={colIdx}>
                            <input
                              value={cell}
                              onChange={(e) => {
                                const updated = tableRowsData.map((r, rI) =>
                                  rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? e.target.value : c)) : r
                                );
                                setTableRowsData(updated);
                              }}
                              placeholder="Value..."
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const newRow = new Array(tableHeaders.length).fill("");
                    setTableRowsData([...tableRowsData, newRow]);
                  }}
                >
                  + Add Row
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    if (tableHeaders.length < 8) {
                      setTableHeaders([...tableHeaders, `Column ${tableHeaders.length + 1}`]);
                      setTableRowsData(tableRowsData.map((r) => [...r, ""]));
                    }
                  }}
                >
                  + Add Column
                </button>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsTableModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertTableIntoEditor}>
                ⊞ Insert Table into Manuscript
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 3: DIAGRAM STUDIO (DRAW / INSERT DIAGRAM)
         ======================================================== */}
      {isDiagramModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsDiagramModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: "880px" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-violet" style={{ marginBottom: "6px" }}>Academic Visuals</span>
                <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>
                  Academic Diagram & Flowchart Studio
                </h3>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setIsDiagramModalOpen(false)}>✕</button>
            </div>

            <div className="modal-body">
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                Draw process flows, system architectures, and conceptual frameworks. Live SVG preview updates as you type.
              </p>

              <div className="form-group">
                <label className="form-label">Figure Title / Caption</label>
                <input
                  className="form-input"
                  value={diagramModalCaption}
                  onChange={(e) => setDiagramModalCaption(e.target.value)}
                  placeholder="e.g. Figure 4.1: Research Methodology Flowchart"
                />
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "14px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: "600" }}>Diagram Presets:</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("flowchart")}>
                  Process Flowchart
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("architecture")}>
                  System Architecture
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("framework")}>
                  Conceptual Framework
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyDiagramPreset("sequence")}>
                  Sequence Flow
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", minHeight: "280px" }}>
                <div>
                  <label className="form-label" style={{ fontSize: "0.8rem" }}>Mermaid Diagram Definition</label>
                  <textarea
                    className="form-input"
                    style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem", height: "260px", resize: "none" }}
                    value={diagramModalCode}
                    onChange={(e) => setDiagramModalCode(e.target.value)}
                    placeholder="Enter Mermaid diagram code..."
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: "0.8rem" }}>Live Visual Rendering</label>
                  <div
                    ref={diagramModalPreviewRef}
                    style={{
                      height: "260px",
                      background: "rgba(0, 0, 0, 0.3)",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
                      borderRadius: "var(--radius-sm)",
                      padding: "16px",
                      overflow: "auto",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsDiagramModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleInsertDiagramIntoEditor}>
                📊 Insert Diagram into Manuscript
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 4: GEMINI API KEY FAILOVER POOL MANAGER
         ======================================================== */}
      {isKeyModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsKeyModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-emerald" style={{ marginBottom: "6px" }}>Auto-Failover Active</span>
                <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#ffffff" }}>
                  Gemini API Key Failover Pool
                </h3>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setIsKeyModalOpen(false)}>✕</button>
            </div>

            <div className="modal-body">
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "16px" }}>
                When writing limits or hourly quotas (429) are reached on one key, ProjectPilot automatically fails over to the next available backup key in the rotation pool so your writing is never interrupted.
              </p>

              <div style={{ fontSize: "0.85rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                Configured Key Pool ({keysStatus.totalKeys || 3} Active):
              </div>

              <div className="key-pool-list">
                {(keysStatus.keys && keysStatus.keys.length > 0
                  ? keysStatus.keys
                  : [
                      { index: 1, preview: "AQ.Ab8...NwNwQ", isActive: true },
                      { index: 2, preview: "AQ.Ab8...fZ4w", isActive: false },
                      { index: 3, preview: "AQ.Ab8...JGWA", isActive: false }
                    ]
                ).map((k) => (
                  <div key={k.index} className={`key-pool-item ${k.isActive ? "active" : ""}`}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ fontSize: "1.1rem" }}>{k.isActive ? "🟢" : "🛡️"}</span>
                      <div>
                        <div style={{ fontSize: "0.88rem", fontWeight: "600", color: "#ffffff" }}>
                          API Key #{k.index}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                          {k.preview}
                        </div>
                      </div>
                    </div>
                    <span className={`badge ${k.isActive ? "badge-emerald" : "badge-violet"}`}>
                      {k.isActive ? "Active Writing Key" : "Standby Backup"}
                    </span>
                  </div>
                ))}
              </div>

              <div className="form-group" style={{ marginTop: "20px" }}>
                <label className="form-label">Add / Override Custom API Key in Browser (Optional)</label>
                <input
                  className="form-input"
                  type="password"
                  value={customApiKey}
                  onChange={(e) => setCustomApiKey(e.target.value)}
                  placeholder="Paste additional Gemini API key..."
                />
                {customKeyError && <p className="form-error">{customKeyError}</p>}
                <p className="upload-help">
                  Keys are stored locally in your browser and used as top priority before falling back to .env.local keys.
                </p>
              </div>

              {customApiKey && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: "#f87171", padding: "4px 8px" }}
                  onClick={handleClearCustomKey}
                >
                  Clear Browser Key
                </button>
              )}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsKeyModalOpen(false)}>
                Close
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveCustomKey}>
                Save & Activate Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 5: EXPORT PRELIMINARY PAGES, PROPOSAL, OR FULL PROJECT
         ======================================================== */}
      {isExportModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsExportModalOpen(false)}>
          <div
            className="modal-card"
            style={{
              maxWidth: "760px",
              padding: "28px",
              background: "linear-gradient(135deg, rgba(26, 20, 50, 0.98), rgba(15, 12, 35, 0.98))",
              border: "1px solid rgba(139, 92, 246, 0.4)",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.8)"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ marginBottom: "20px" }}>
              <div>
                <span className="badge badge-cyan" style={{ marginBottom: "6px" }}>Submission Export</span>
                <h3 style={{ fontSize: "1.3rem", fontWeight: "700", color: "#ffffff", margin: 0 }}>
                  Export Academic Manuscript
                </h3>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", margin: "4px 0 0" }}>
                  Select the required academic submission stage for your institution
                </p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setIsExportModalOpen(false)} style={{ fontSize: "1.1rem", padding: "4px 10px" }}>
                ✕
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "18px", marginBottom: "20px" }}>
              {/* PRELIMINARY PAGES */}
              <div
                style={{
                  padding: "20px",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(34, 211, 238, 0.06)",
                  border: "1px solid rgba(34, 211, 238, 0.3)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
              >
                <div>
                  <div style={{ marginBottom: "10px" }}>
                    <span style={{
                      fontSize: "0.72rem",
                      fontWeight: "700",
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      padding: "3px 8px",
                      borderRadius: "4px",
                      background: "rgba(34, 211, 238, 0.14)",
                      color: "#a5f3fc"
                    }}>
                      Front Matter
                    </span>
                  </div>
                  <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                    Preliminary Pages
                  </h4>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: "1.45", marginBottom: "12px" }}>
                    Download the title page and available preliminary pages without including Chapters 1–3 or the main manuscript.
                  </p>
                  <ul style={{ fontSize: "0.76rem", color: "var(--text-muted)", paddingLeft: "16px", lineHeight: "1.65", margin: "0 0 18px 0" }}>
                    <li>Title page</li>
                    <li>Declaration & Certification</li>
                    <li>Dedication & Acknowledgements</li>
                    <li>Abstract and contents, when available</li>
                    <li>Lists of tables and figures, when available</li>
                  </ul>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setIsExportModalOpen(false);
                      handleExportWord(null, { preliminaryOnly: true });
                    }}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    Download Preliminary Pages (.docx)
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setIsExportModalOpen(false);
                      handleExportPdf(null, { preliminaryOnly: true });
                    }}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    Export Preliminary Pages PDF
                  </button>
                </div>
              </div>

              {/* STAGE 1: CHAPTERS 1-3 PROPOSAL */}
              <div
                style={{
                  padding: "20px",
                  borderRadius: "var(--radius-sm)",
                  background: "linear-gradient(135deg, rgba(139, 92, 246, 0.18), rgba(99, 102, 241, 0.08))",
                  border: "1px solid rgba(139, 92, 246, 0.5)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: "700",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "rgba(139, 92, 246, 0.35)",
                        color: "#f3e8ff"
                      }}
                    >
                      Pre-Data Defense
                    </span>
                    <span style={{ fontSize: "0.82rem", color: "var(--violet-300)", fontWeight: "600" }}>
                      Chapters 1 – 3
                    </span>
                  </div>
                  <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                    Research Proposal
                  </h4>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: "1.45", marginBottom: "12px" }}>
                    Required by most universities for Departmental Proposal Defense & supervisor sign-off before gathering empirical data (Chapters 4 & 5).
                  </p>
                  <ul style={{ fontSize: "0.76rem", color: "var(--text-muted)", paddingLeft: "16px", lineHeight: "1.65", margin: "0 0 18px 0" }}>
                    <li>Proposal Title Page & Certification</li>
                    <li>TOC & List of Tables/Figures (Ch 1–3)</li>
                    <li>Chapter 1: Introduction</li>
                    <li>Chapter 2: Literature Review</li>
                    <li>Chapter 3: Research Methodology</li>
                    <li>Complete References list (APA 7th)</li>
                    <li>Appendices (Questionnaires / Instruments)</li>
                  </ul>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setIsExportModalOpen(false);
                      handleExportWord(3);
                    }}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    📄 Download Proposal (.docx)
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setIsExportModalOpen(false);
                      handleExportPdf(3);
                    }}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    Export Proposal PDF
                  </button>
                </div>
              </div>

              {/* STAGE 2: FULL 5-CHAPTER PROJECT */}
              <div
                style={{
                  padding: "20px",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: "700",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "rgba(255, 255, 255, 0.08)",
                        color: "var(--text-secondary)"
                      }}
                    >
                      Final Defense
                    </span>
                    <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)", fontWeight: "600" }}>
                      Chapters 1 – 5
                    </span>
                  </div>
                  <h4 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff", marginBottom: "8px" }}>
                    Full Project Manuscript
                  </h4>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: "1.45", marginBottom: "12px" }}>
                    Complete bound manuscript for final external defense, departmental archiving, and graduation clearance.
                  </p>
                  <ul style={{ fontSize: "0.76rem", color: "var(--text-muted)", paddingLeft: "16px", lineHeight: "1.65", margin: "0 0 18px 0" }}>
                    <li>Full Degree Title Page & Certification</li>
                    <li>Declaration, Dedication, Acknowledgements</li>
                    <li>Complete Abstract (150–300 words)</li>
                    <li>Full Table of Contents (Chapters 1–5)</li>
                    <li>Chapter 4: Results & Data Analysis</li>
                    <li>Chapter 5: Discussion & Recommendations</li>
                    <li>References & Appendices</li>
                  </ul>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setIsExportModalOpen(false);
                      handleExportWord();
                    }}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    📚 Download Full Project (.docx)
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setIsExportModalOpen(false);
                      handleExportPdf();
                    }}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    Export Full PDF
                  </button>
                </div>
              </div>
            </div>

            <div style={{ textAlign: "center", fontSize: "0.78rem", color: "var(--text-muted)" }}>
              All exports are formatted to Nigerian university specifications (A4, 1-inch margins, Times New Roman 12pt, 1.5 spacing, APA 7th).
            </div>
          </div>
        </div>
      )}

      {isProfileModalOpen && accountUser && (
        <div className="modal-overlay" onClick={() => !profileBusy && setIsProfileModalOpen(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-dialog-title"
            style={{ maxWidth: "480px" }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id="profile-dialog-title" style={{ color: "#ffffff", fontSize: "1.25rem" }}>Edit profile</h2>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "4px" }}>Update the name shown on your account.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Close profile dialog" onClick={() => setIsProfileModalOpen(false)}>
                ×
              </button>
            </div>
            <form onSubmit={handleProfileSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-name">Name</label>
                  <input
                    className="form-input"
                    id="profile-name"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    value={profileName}
                    onChange={(event) => setProfileName(event.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-email">Email address</label>
                  <input className="form-input" id="profile-email" value={accountUser.email || ""} readOnly />
                </div>
                {profileError && <p role="alert" style={{ color: "#fca5a5", fontSize: "0.88rem" }}>{profileError}</p>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsProfileModalOpen(false)} disabled={profileBusy}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={profileBusy}>{profileBusy ? "Saving…" : "Save profile"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAccountModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => {
            setIsAccountModalOpen(false);
            setShowAccountPassword(false);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-dialog-title"
            style={{ maxWidth: "480px" }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id="account-dialog-title" style={{ color: "#ffffff", fontSize: "1.25rem" }}>
                  {accountMode === "sign-up" ? "Create your account" : "Sign in to ProjectPilot"}
                </h2>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "4px" }}>
                  Save your project and continue writing on another device.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="Close account dialog"
                onClick={() => {
                  setIsAccountModalOpen(false);
                  setShowAccountPassword(false);
                }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAccountSubmit}>
              <div className="modal-body">
                {accountMode === "sign-up" && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="account-name">Name</label>
                    <input className="form-input" id="account-name" name="name" autoComplete="name" maxLength={100} required />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label" htmlFor="account-email">Email address</label>
                  <input className="form-input" id="account-email" name="email" type="email" autoComplete="email" maxLength={254} required />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="account-password">Password</label>
                  <div className="password-input-wrapper">
                    <input
                      className="form-input"
                      id="account-password"
                      name="password"
                      type={showAccountPassword ? "text" : "password"}
                      autoComplete={accountMode === "sign-up" ? "new-password" : "current-password"}
                      minLength={8}
                      maxLength={128}
                      required
                    />
                    <button
                      type="button"
                      className="password-visibility-toggle"
                      aria-label={showAccountPassword ? "Hide password" : "Show password"}
                      aria-pressed={showAccountPassword}
                      onClick={() => setShowAccountPassword((visible) => !visible)}
                    >
                      {showAccountPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
                <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginBottom: "14px" }}>
                  Your project drafts and uploaded-document extracts are stored in your Neon account.
                </p>
                {accountError && (
                  <p role="alert" style={{ color: "#fca5a5", fontSize: "0.88rem", marginBottom: "14px" }}>
                    {accountError}
                  </p>
                )}
                {accountNotice && (
                  <p role="status" style={{ color: "var(--emerald-400)", fontSize: "0.88rem", marginBottom: "14px" }}>
                    {accountNotice}
                  </p>
                )}
              </div>
              <div className="modal-footer" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setAccountMode(accountMode === "sign-up" ? "sign-in" : "sign-up");
                    setShowAccountPassword(false);
                    setAccountError("");
                    setAccountNotice("");
                  }}
                  disabled={accountBusy}
                >
                  {accountMode === "sign-up" ? "Already have an account? Sign in" : "New here? Create an account"}
                </button>
                <button className="btn btn-primary btn-sm" type="submit" disabled={accountBusy}>
                  {accountBusy ? "Please wait..." : accountMode === "sign-up" ? "Create account" : "Sign in"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

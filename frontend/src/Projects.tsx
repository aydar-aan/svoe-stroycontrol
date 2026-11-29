import { ConstructionProfile, ControlGatesPanel } from "./ConstructionGuide";
import { useGuidance, type ControlGates } from "./guidance";
import { CompletionPanel } from "./Completion";
import { useEffect, useState, type SubmitEvent } from "react";

import { api, errorMessage, type Account, type Project } from "./api/client";

import { Field, Notice, PageTitle } from "./components";
import { ContractorCard } from "./ContractorCard";
import { ActorLabel } from "./Participants";

import {
  ContractorRegistry,
  type ContractorRegistryItem,
} from "./ContractorRegistry";
import { Preparation } from "./Preparation";
import { StageList } from "./Stages";
const date = (value: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));

function EditIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

export function ProjectList({ account }: Readonly<{ account: Account }>) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setError("");
    api
      .list()
      .then((data) => {
        if (current) setProjects(data);
      })
      .catch((error_) => {
        if (current) setError(errorMessage(error_));
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  const customer = account.role === "CUSTOMER";

  function startEdit(project: Project) {
    if (project.contractorId) return;
    setEditingId(project.id);
    setEditName(project.name);
    setEditAddress(project.address);
    setEditErrors({});
    setConfirmDeleteId(null);
  }

  async function saveEdit(event: SubmitEvent, project: Project) {
    event.preventDefault();
    const fields: Record<string, string> = {};
    if (!editName.trim()) fields.name = "Укажите название дома";
    if (!editAddress.trim()) fields.address = "Укажите адрес дома";
    setEditErrors(fields);
    if (Object.keys(fields).length > 0) return;
    setActionBusyId(project.id);
    try {
      const updated = await api.updateProject(project, {
        name: editName,
        address: editAddress,
      });
      setProjects((prev) =>
        prev ? prev.map((p) => (p.id === project.id ? updated : p)) : prev,
      );
      setEditingId(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setActionBusyId(null);
    }
  }

  async function confirmDelete(project: Project) {
    if (project.contractorId) return;
    setActionBusyId(project.id);
    try {
      await api.deleteProject(project);
      setProjects((prev) =>
        prev ? prev.filter((p) => p.id !== project.id) : prev,
      );
      setConfirmDeleteId(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setActionBusyId(null);
    }
  }
  function renderProjects() {
    if (error) {
      return (
        <Notice error>
          {error}{" "}
          <button
            type="button"
            className="text-button"
            onClick={() => setAttempt(attempt + 1)}
          >
            Повторить загрузку
          </button>
        </Notice>
      );
    }
    if (projects === null) {
      return <Notice>Загружаем объекты…</Notice>;
    }
    if (projects.length === 0) {
      return (
        <section className="panel empty-state">
          <span className="empty-icon" aria-hidden="true">
            ⌂
          </span>
          <h2>
            {customer
              ? "У каждого дома есть начало"
              : "Вас пока не назначили на объект"}
          </h2>
          <p>
            {customer
              ? "Создайте карточку дома, чтобы проверить участок, рассчитать ипотечный платёж и подготовить заявку подрядчику."
              : `Попросите заказчика назначить вас по email ${account.email}. После отправки заявки карточка появится здесь.`}
          </p>
          {customer && (
            <a className="button primary" href="#/projects/new">
              Создать первую карточку
            </a>
          )}
        </section>
      );
    }
    return (
      <>
        <p className="list-count">Объектов: {projects.length}</p>
        <div className="project-grid">
          {projects.map((project) => {
            function contractorStatus() {
              if (project.preparationClosed) {
                return "Предложение отклонено";
              }
              if (project.contractorId) {
                return "Подрядчик назначен";
              }
              return "Без подрядчика";
            }
            const canModify =
              customer &&
              account.id === project.customerId &&
              !project.contractorId;
            const isEditing = editingId === project.id;
            const isDeleting = confirmDeleteId === project.id;
            const isBusy = actionBusyId === project.id;

            return (
              <div className="panel project-card" key={project.id}>
                <div className="card-top">
                  <a
                    className="object-icon-link"
                    href={`#/projects/${project.id}`}
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <span className="object-icon">⌂</span>
                  </a>
                  <div className="card-top-right">
                    <span
                      className={`badge ${project.contractorId ? "assigned" : ""}`}
                    >
                      {contractorStatus()}
                    </span>
                    {canModify && !isEditing && !isDeleting && (
                      <div className="icon-actions">
                        <button
                          type="button"
                          className="icon-action-btn"
                          aria-label="Редактировать"
                          title="Редактировать"
                          onClick={() => startEdit(project)}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="icon-action-btn danger"
                          aria-label="Удалить"
                          title="Удалить"
                          onClick={() => {
                            setConfirmDeleteId(project.id);
                            setEditingId(null);
                          }}
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <a
                  className="project-card-link"
                  href={`#/projects/${project.id}`}
                >
                  <h2>{project.name}</h2>
                  <p>{project.address}</p>
                  <div className="card-footer">
                    <span>Создан {date(project.createdAt)}</span>
                    <span aria-hidden="true">↗</span>
                  </div>
                </a>

                {canModify && isEditing && (
                  <form
                    className="project-inline-edit"
                    onSubmit={(e) => void saveEdit(e, project)}
                  >
                    <Field
                      id={`edit-name-${project.id}`}
                      label="Название дома"
                      required
                      maxLength={120}
                      value={editName}
                      error={editErrors.name}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                    <Field
                      id={`edit-address-${project.id}`}
                      label="Адрес дома"
                      required
                      maxLength={300}
                      value={editAddress}
                      error={editErrors.address}
                      onChange={(e) => setEditAddress(e.target.value)}
                    />
                    <div className="form-actions">
                      <button
                        type="submit"
                        className="button primary"
                        disabled={isBusy}
                      >
                        Сохранить
                      </button>
                      <button
                        type="button"
                        className="button secondary"
                        disabled={isBusy}
                        onClick={() => setEditingId(null)}
                      >
                        Отмена
                      </button>
                    </div>
                  </form>
                )}

                {canModify && isDeleting && (
                  <div className="project-delete-confirm">
                    <p>
                      Удалить объект <strong>«{project.name}»</strong>?
                    </p>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="button primary danger-solid"
                        disabled={isBusy}
                        onClick={() => void confirmDelete(project)}
                      >
                        Подтвердить удаление
                      </button>
                      <button
                        type="button"
                        className="button secondary"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <>
      <div className="heading-row">
        <PageTitle
          eyebrow={customer ? "Кабинет заказчика" : "Кабинет подрядчика"}
          description={
            customer
              ? "Ваши дома и участники строительства. Начните с карточки объекта."
              : "Здесь собраны объекты, на которые вас назначили заказчики."
          }
        >
          Мои объекты
        </PageTitle>
        {customer && (
          <a href="#/projects/new" className="button primary">
            + Создать карточку
          </a>
        )}
      </div>
      {renderProjects()}
    </>
  );
}

export function CreateProject() {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<Record<string, string>>({});
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const fields: Record<string, string> = {};
    if (!name.trim()) fields.name = "Укажите название дома";
    if (!address.trim()) fields.address = "Укажите адрес дома";
    setInvalid(fields);
    if (Object.keys(fields).length) return;
    setBusy(true);
    setError("");
    try {
      const project = await api.create({ name, address });
      window.location.hash = `/projects/${project.id}?created`;
    } catch (error_) {
      setError(errorMessage(error_));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <a className="back-link" href="#/projects">
        ← Мои объекты
      </a>
      <PageTitle
        eyebrow="Новый объект"
        description="Дайте дому понятное название и укажите адрес. Подрядчика можно назначить после создания."
      >
        Создать карточку дома
      </PageTitle>
      <section className="panel form-panel">
        {error && <Notice error>{error}</Notice>}
        <form onSubmit={submit} aria-busy={busy}>
          <Field
            id="name"
            label="Название дома"
            hint="Например, Дом в Берёзовке"
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={invalid.name}
          />
          <Field
            id="address"
            label="Адрес дома"
            hint="Населённый пункт, улица и номер дома или участка"
            required
            maxLength={300}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            error={invalid.address}
          />
          <div className="form-actions">
            <button type="submit" className="button primary" disabled={busy}>
              {busy ? "Создаём…" : "Создать карточку"}
            </button>
            <a className="button secondary" href="#/projects">
              Отмена
            </a>
          </div>
        </form>
      </section>
    </>
  );
}

export function ProjectDetail({
  id,
  account,
  created,
}: Readonly<{
  id: string;
  account: Account;
  created: boolean;
}>) {
  const guidance = useGuidance<ControlGates>(`/projects/${id}/control-gates`);
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [modifyBusy, setModifyBusy] = useState(false);
  const [modifyNotice, setModifyNotice] = useState("");

  useEffect(() => {
    let current = true;
    setProject(null);
    setError("");
    setEditing(false);
    setConfirmingDelete(false);
    setModifyNotice("");
    api
      .get(id)
      .then((data) => {
        if (current) setProject(data);
      })
      .catch((error_) => {
        if (current) setError(errorMessage(error_));
      });
    return () => {
      current = false;
    };
  }, [id, attempt]);

  async function saveProjectEdit(event: SubmitEvent) {
    event.preventDefault();
    if (!project || project.contractorId) return;
    const fields: Record<string, string> = {};
    if (!editName.trim()) fields.name = "Укажите название дома";
    if (!editAddress.trim()) fields.address = "Укажите адрес дома";
    setEditErrors(fields);
    if (Object.keys(fields).length > 0) return;
    setModifyBusy(true);
    try {
      const updated = await api.updateProject(project, {
        name: editName,
        address: editAddress,
      });
      setProject(updated);
      setEditing(false);
      setModifyNotice("Данные объекта обновлены.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setModifyBusy(false);
    }
  }

  async function removeCurrentProject() {
    if (!project || project.contractorId) return;
    setModifyBusy(true);
    try {
      await api.deleteProject(project);
      window.location.hash = "/projects";
    } catch (e) {
      setError(errorMessage(e));
      setModifyBusy(false);
    }
  }
  function renderProject() {
    if (error) {
      return (
        <>
          <PageTitle
            eyebrow="Карточка дома"
            description="Проверьте ссылку или вернитесь к своим объектам."
          >
            Не удалось открыть карточку
          </PageTitle>
          <Notice error>
            {error}{" "}
            <button
              type="button"
              className="text-button"
              onClick={() => setAttempt(attempt + 1)}
            >
              Повторить загрузку
            </button>
          </Notice>
        </>
      );
    }
    if (!project) {
      return <Notice>Загружаем карточку…</Notice>;
    }
    return (
      <>
        <PageTitle eyebrow="Карточка дома" description={project.address}>
          {project.name}
        </PageTitle>
        {created && (
          <Notice>
            {project.contractorId
              ? "Карточка создана."
              : "Карточка создана. Теперь можно назначить подрядчика."}
          </Notice>
        )}
        <div className="detail-grid participant-overview">
          <section className="panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Дом и заказчик</p>
                <h2>Об объекте</h2>
              </div>
              {account.id === project.customerId &&
                !project.contractorId &&
                !editing &&
                !confirmingDelete && (
                  <div className="icon-actions">
                    <button
                      type="button"
                      className="icon-action-btn"
                      aria-label="Редактировать объект"
                      title="Редактировать объект"
                      onClick={() => {
                        setEditName(project.name);
                        setEditAddress(project.address);
                        setEditErrors({});
                        setModifyNotice("");
                        setEditing(true);
                      }}
                    >
                      <EditIcon />
                    </button>
                    <button
                      type="button"
                      className="icon-action-btn danger"
                      aria-label="Удалить объект"
                      title="Удалить объект"
                      onClick={() => setConfirmingDelete(true)}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                )}
            </div>
            {modifyNotice && <Notice>{modifyNotice}</Notice>}
            <ActorLabel snapshot={project.ownerPresentation} role="CUSTOMER" />
            {!editing ? (
              <>
                <dl className="object-info-dl">
                  <div>
                    <dt>Адрес</dt>
                    <dd>{project.address}</dd>
                  </div>
                  <div>
                    <dt>Дата создания</dt>
                    <dd>{date(project.createdAt)}</dd>
                  </div>
                </dl>
                {account.id === project.customerId &&
                  !project.contractorId &&
                  confirmingDelete && (
                    <div className="project-delete-confirm">
                      <p>
                        Удалить карточку дома{" "}
                        <strong>«{project.name}»</strong>? До назначения
                        подрядчика объект можно удалить безвозвратно.
                      </p>
                      <div className="form-actions">
                        <button
                          type="button"
                          className="button primary danger-solid"
                          disabled={modifyBusy}
                          onClick={() => void removeCurrentProject()}
                        >
                          {modifyBusy ? "Удаляем…" : "Подтвердить удаление"}
                        </button>
                        <button
                          type="button"
                          className="button secondary"
                          disabled={modifyBusy}
                          onClick={() => setConfirmingDelete(false)}
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}
                {account.id === project.customerId &&
                  Boolean(project.contractorId) && (
                    <p className="hint">
                      Подрядчик назначен — редактирование и удаление объекта
                      недоступны.
                    </p>
                  )}
              </>
            ) : (
              <form
                className="project-inline-edit"
                onSubmit={(e) => void saveProjectEdit(e)}
              >
                <Field
                  id="edit-project-name"
                  label="Название дома"
                  required
                  maxLength={120}
                  value={editName}
                  error={editErrors.name}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <Field
                  id="edit-project-address"
                  label="Адрес дома"
                  required
                  maxLength={300}
                  value={editAddress}
                  error={editErrors.address}
                  onChange={(e) => setEditAddress(e.target.value)}
                />
                <div className="form-actions">
                  <button
                    type="submit"
                    className="button primary"
                    disabled={modifyBusy}
                  >
                    {modifyBusy ? "Сохраняем…" : "Сохранить изменения"}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={modifyBusy}
                    onClick={() => setEditing(false)}
                  >
                    Отмена
                  </button>
                </div>
              </form>
            )}
            <p className="privacy-note">
              Данные видны заказчику и назначенной команде подрядчика.
            </p>
          </section>
          <ConstructionProfile key={project.id} projectId={project.id} />
          {project.contractorId ? (
            <ContractorCard
              project={project}
              account={account}
              onChanged={setProject}
            />
          ) : (
            <section className="panel contractor-assign-panel">
              <h2>Подрядчик</h2>
              {account.id === project.customerId ? (
                <AssignContractor id={project.id} onAssigned={setProject} />
              ) : (
                <p>Подрядчик пока не назначен.</p>
              )}
            </section>
          )}
        </div>
        <ControlGatesPanel state={guidance} />
        {project.processMode !== "PROPOSAL_REQUIRED" &&
          account.id === project.customerId && (
            <section
              className="panel"
              id="preparation-title"
              tabIndex={-1}
              aria-label="Подготовка строительства"
            >
              <h2>Участок и ипотека</h2>
              <Notice>
                В карточке прежнего процесса нет черновика заявки. Проверка
                участка и расчёт доступны в новой карточке при подготовке
                строительства.
              </Notice>
            </section>
          )}
        {project.processMode === "PROPOSAL_REQUIRED" && (
          <Preparation
            project={project}
            account={account}
            onChanged={setProject}
          />
        )}
        {(project.processMode !== "PROPOSAL_REQUIRED" ||
          project.approvedProposalId) && (
          <>
            <StageList
              guidance={
                !guidance.refreshing && !guidance.error ? guidance.data : null
              }
              key={project.approvedProposalId ?? "legacy"}
              project={project}
              account={account}
            />
            <CompletionPanel
              project={project}
              account={account}
              onChanged={setProject}
            />
          </>
        )}
      </>
    );
  }
  return (
    <>
      <a className="back-link" href="#/projects">
        ← Мои объекты
      </a>
      {renderProject()}
    </>
  );
}

function AssignContractor({
  id,
  onAssigned,
}: Readonly<{
  id: string;
  onAssigned: (project: Project) => void;
}>) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showRegistry, setShowRegistry] = useState(false);

  async function selectFromRegistry(contractor: ContractorRegistryItem) {
    setEmail(contractor.email);
    setShowRegistry(false);
    setBusy(true);
    setError("");
    try {
      const assigned = await api.assign(id, { email: contractor.email });
      onAssigned(assigned);
    } catch (error_) {
      setError(errorMessage(error_));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const clean = email.trim();
    if (!clean) {
      setError("Укажите email подрядчика");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const assigned = await api.assign(id, { email: clean });
      onAssigned(assigned);
    } catch (error_) {
      setError(errorMessage(error_));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p>
        Назначьте подрядчика, зарегистрированного в сервисе и заполнившего
        профиль организации. Демо-профили из реестра синтетические и могут не
        соответствовать реальному аккаунту.
      </p>
      <form
        onSubmit={submit}
        aria-busy={busy}
        className="contractor-invite-form"
      >
        <Field
          id="contractor-email"
          label="Email подрядчика"
          hint="Назначить можно аккаунт с заполненным профилем организации"
          type="email"
          required
          maxLength={320}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError("");
          }}
          error={error || undefined}
        />
        <div className="form-actions">
          <button type="submit" className="button primary" disabled={busy}>
            {busy ? "Назначаем…" : "Назначить подрядчика"}
          </button>
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => setShowRegistry((v) => !v)}
          >
            {showRegistry
              ? "Скрыть реестр подрядчиков"
              : "Выбрать из реестра подрядчиков"}
          </button>
        </div>
      </form>
      {showRegistry && (
        <div className="embedded-registry-wrap">
          <ContractorRegistry
            embedded
            onSelectContractor={(contractor) =>
              void selectFromRegistry(contractor)
            }
          />
        </div>
      )}
    </>
  );
}

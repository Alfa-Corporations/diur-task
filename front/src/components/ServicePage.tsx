import { useMemo, useState, type ReactNode } from "react";
import { Alert, Button, Card, Form, Modal, Spinner } from "react-bootstrap";
import { Plus, Search, Trash2 } from "lucide-react";

export interface ServicePageProps<T> {
  title: string;
  eyebrow?: string;
  items: T[];
  loading: boolean;
  error: boolean;
  searchLabel?: string;
  getSearchText: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  renderForm: (item: T | null, close: () => void) => ReactNode;
  onDelete: (item: T) => void;
  getDeleteLabel: (item: T) => string;
  emptyText: string;
  addLabel?: string;
  canEdit?: (item: T) => boolean;
  canDelete?: (item: T) => boolean;
}

/** Renderiza una sección de registros con búsqueda, creación y eliminación. */
export function ServicePage<T extends { id: string }>({
  title,
  eyebrow = "Gestión personal",
  items,
  loading,
  error,
  searchLabel = "Buscar",
  getSearchText,
  renderItem,
  renderForm,
  onDelete,
  getDeleteLabel,
  emptyText,
  addLabel = "Agregar",
  canEdit = () => true,
  canDelete = () => true,
}: ServicePageProps<T>) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<T | null | undefined>(undefined);
  /** Implementa la operación local denominada close. */
  const close = () => setEditing(undefined);
  /** Implementa la operación local denominada filtered. */
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle
      ? items.filter((item) => getSearchText(item).toLowerCase().includes(needle))
      : items;
  }, [getSearchText, items, search]);

  return (
    <div className="content-page service-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
        </div>
        <Button className="quick-add-button" onClick={() => setEditing(null)}>
          <Plus size={18} />
          {addLabel}
        </Button>
      </div>

      <div className="service-toolbar">
        <div className="service-search">
          <Search size={16} />
          <Form.Control
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
          />
        </div>
      </div>

      {error && <Alert variant="danger">No se pudieron cargar los datos.</Alert>}
      {loading ? (
        <div className="service-loading" role="status">
          <Spinner animation="border" />
        </div>
      ) : filtered.length ? (
        <div className="service-list">
          {filtered.map((item) => (
            <Card className="service-record" key={item.id}>
              <Card.Body>
                {renderItem(item)}
                <div className="record-actions">
                  {canEdit(item) && (
                    <Button variant="outline-secondary" size="sm" onClick={() => setEditing(item)}>
                      Editar
                    </Button>
                  )}
                  {canDelete(item) && (
                    <Button
                      variant="outline-danger"
                      size="sm"
                      aria-label={`Eliminar ${getDeleteLabel(item)}`}
                      onClick={() => onDelete(item)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              </Card.Body>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="empty-state-card">
          <Card.Body>
            <h2>{emptyText}</h2>
            <p>Usa el botón Agregar para crear el primer registro.</p>
          </Card.Body>
        </Card>
      )}

      <Modal show={editing !== undefined} onHide={close} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title className="h5">
            {editing ? `Editar ${title.toLowerCase()}` : `Crear ${title.toLowerCase()}`}
          </Modal.Title>
        </Modal.Header>
        {editing !== undefined && <Modal.Body>{renderForm(editing, close)}</Modal.Body>}
      </Modal>
    </div>
  );
}

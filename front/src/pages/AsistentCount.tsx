import { useState } from "react";
import { Button, Card } from "react-bootstrap";
import { Minus, Plus, RotateCcw, UsersRound } from "lucide-react";

export function AsistentCount() {
  const [count, setCount] = useState(0);

  return (
    <div className="content-page attendance-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Servicio y reuniones</p>
          <h1>Contador de asistencia</h1>
          <p className="attendance-description">Suma o resta asistentes de uno en uno.</p>
        </div>
      </div>

      <Card className="attendance-counter-card">
        <Card.Body>
          <div className="attendance-counter-label">
            <UsersRound size={20} aria-hidden="true" />
            <span>Personas presentes</span>
          </div>
          <output
            className="attendance-count"
            aria-live="polite"
            aria-atomic="true"
            aria-label={`${count} ${count === 1 ? "asistente" : "asistentes"}`}
          >
            {count}
          </output>
          <p className="attendance-count-caption">{count === 1 ? "asistente" : "asistentes"}</p>

          <div className="attendance-counter-actions">
            <Button
              className="attendance-counter-button attendance-decrease-button"
              variant="outline-secondary"
              onClick={() => setCount((current) => Math.max(0, current - 1))}
              disabled={count === 0}
              aria-label="Disminuir asistencia en 1"
            >
              <Minus size={20} aria-hidden="true" />
              Disminuir 1
            </Button>
            <Button
              className="attendance-counter-button attendance-increase-button"
              onClick={() => setCount((current) => current + 1)}
              aria-label="Sumar 1 a la asistencia"
            >
              <Plus size={20} aria-hidden="true" />
              Sumar 1
            </Button>
          </div>

          <Button
            className="attendance-reset-button"
            variant="link"
            onClick={() => setCount(0)}
            disabled={count === 0}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Reiniciar contador
          </Button>
        </Card.Body>
      </Card>
    </div>
  );
}

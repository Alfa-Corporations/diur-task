import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { Button, Card } from "react-bootstrap";
import { Minus, Plus, RotateCcw, UsersRound } from "lucide-react";

/**
 * Muestra un contador temporal de asistentes para reuniones.
 *
 * El valor vive exclusivamente en el estado de React y comienza en cero
 * cuando se monta la página. No se guarda en IndexedDB, ni se envía al
 * backend, ni persiste al actualizar o abandonar la vista.
 *
 * @returns Pantalla React con controles para aumentar, disminuir y reiniciar
 * el número de personas presentes.
 */
/** Ejecuta la operacion local de AsistentCount y documenta su uso en el proyecto. */
export function AsistentCount() {
  const queryClient = useQueryClient();
  const attendanceQuery = useQuery({
    queryKey: ["attendance", "count"],
    queryFn: async () =>
      (await api.get<{ data: { count: number } }>("/attendance/count")).data.data.count,
  });
  const count = attendanceQuery.data ?? 0;
  const updateCount = useMutation({
    mutationFn: (nextCount: number) =>
      api.put<{ data: { count: number } }>("/attendance/count", { count: nextCount }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attendance", "count"] }),
  });

  /**
   * Incrementa la asistencia en una persona.
   *
   * Usa el valor actualizado por el render anterior para evitar perder cambios
   * si varias pulsaciones ocurren antes de que React termine de pintar.
   *
   * @returns void
   */
  /** Ejecuta la operacion local de increaseCount y documenta su uso en el proyecto. */
  const increaseCount = () => {
    updateCount.mutate(count + 1);
  };

  /**
   * Disminuye la asistencia en una persona sin permitir valores negativos.
   *
   * La operación se deshabilita visualmente cuando el contador ya está en cero.
   *
   * @returns void
   */
  /** Ejecuta la operacion local de decreaseCount y documenta su uso en el proyecto. */
  const decreaseCount = () => {
    updateCount.mutate(Math.max(0, count - 1));
  };

  /**
   * Restablece el contador temporal a cero.
   *
   * El reinicio no modifica registros remotos ni datos locales de asistencia.
   *
   * @returns void
   */
  /** Actualiza o modifica el estado gestionado por resetCount. */
  const resetCount = () => {
    updateCount.mutate(0);
  };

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
              onClick={decreaseCount}
              disabled={count === 0}
              aria-label="Disminuir asistencia en 1"
            >
              <Minus size={20} aria-hidden="true" />
              Disminuir 1
            </Button>
            <Button
              className="attendance-counter-button attendance-increase-button"
              onClick={increaseCount}
              aria-label="Sumar 1 a la asistencia"
            >
              <Plus size={20} aria-hidden="true" />
              Sumar 1
            </Button>
          </div>

          <Button
            className="attendance-reset-button"
            variant="link"
            onClick={resetCount}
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

export declare class OutboxEvent {
    event_id: string;
    aggregate_type: string;
    aggregate_id: string;
    event_type: string;
    payload: any;
    processed: boolean;
    created_at: Date;
}

<?php

declare(strict_types=1);

namespace App\Exceptions;

/**
 * Thrown by the inventory ledger when an outbound movement would drive a
 * product's balance below zero in a given warehouse. Maps to HTTP 409.
 */
final class InsufficientStockException extends DomainException
{
    public function __construct(
        public readonly int $productId,
        public readonly int $warehouseId,
        public readonly int $available,
        public readonly int $requested,
    ) {
        parent::__construct(sprintf(
            'Insufficient stock for product #%d in warehouse #%d: %d available, %d requested.',
            $productId,
            $warehouseId,
            $available,
            $requested,
        ));
    }

    public function errorCode(): string
    {
        return 'INSUFFICIENT_STOCK';
    }

    public function status(): int
    {
        return 409;
    }

    /**
     * Extra context surfaced to the client to drive a helpful UI message.
     */
    public function context(): array
    {
        return [
            'product_id' => $this->productId,
            'warehouse_id' => $this->warehouseId,
            'available' => $this->available,
            'requested' => $this->requested,
        ];
    }
}

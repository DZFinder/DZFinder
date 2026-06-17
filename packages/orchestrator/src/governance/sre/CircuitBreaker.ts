import type { CircuitBreakerConfig, CircuitState } from "./types.ts";

export class CircuitBreaker {
  private _state: CircuitState = "closed";
  private _failureCount = 0;
  private _lastFailureTime = 0;
  private _halfOpenSuccesses = 0;
  private _halfOpenRequests = 0;
  private readonly _config: CircuitBreakerConfig;

  constructor(config: CircuitBreakerConfig) {
    this._config = config;
  }

  get state(): CircuitState {
    if (this._state === "open") {
      const elapsed = Date.now() - this._lastFailureTime;
      if (elapsed >= this._config.resetTimeoutMs) {
        this._state = "half_open";
        this._halfOpenRequests = 0;
        this._halfOpenSuccesses = 0;
      }
    }
    return this._state;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const state = this.state;

    if (state === "open") {
      throw new Error(`Circuit breaker "${this._config.name}" is open`);
    }

    if (state === "half_open") {
      if (this._halfOpenRequests >= this._config.halfOpenMaxRequests) {
        throw new Error(`Circuit breaker "${this._config.name}" half-open limit reached`);
      }
      this._halfOpenRequests++;
    }

    try {
      const result = await fn();
      this._onSuccess();
      return result;
    } catch (err) {
      this._onFailure();
      throw err;
    }
  }

  private _onSuccess(): void {
    if (this._state === "half_open") {
      this._halfOpenSuccesses++;
      if (this._halfOpenSuccesses >= this._config.halfOpenMaxRequests) {
        this._state = "closed";
        this._failureCount = 0;
      }
    } else if (this._state === "closed") {
      this._failureCount = 0;
    }
  }

  private _onFailure(): void {
    this._failureCount++;
    this._lastFailureTime = Date.now();

    if (this._state === "half_open") {
      this._state = "open";
    } else if (this._state === "closed") {
      if (this._failureCount >= this._config.failureThreshold) {
        this._state = "open";
      }
    }
  }

  reset(): void {
    this._state = "closed";
    this._failureCount = 0;
    this._halfOpenRequests = 0;
    this._halfOpenSuccesses = 0;
  }
}

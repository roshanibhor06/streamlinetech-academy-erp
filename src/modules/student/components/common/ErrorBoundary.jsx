import { Component } from "react";

// Shows the error on screen instead of a blank page.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="alert alert-danger">
        <strong>This page crashed.</strong>
        <pre className="mb-0 mt-2" style={{ whiteSpace: "pre-wrap" }}>
          {String(this.state.error.stack || this.state.error)}
        </pre>
      </div>
    );
  }
}

import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button, Checkbox, Input, Select } from "./index.js";

const html = (el) => renderToStaticMarkup(el);

describe("Button", () => {
  it("renders a plain button by default", () => {
    expect(html(<Button>Go</Button>)).toBe('<button type="button">Go</button>');
  });
  it("maps variant, full and extra classes in order", () => {
    expect(
      html(
        <Button variant="primary" full className="desktop">
          Go
        </Button>,
      ),
    ).toBe('<button type="button" class="primary full desktop">Go</button>');
    expect(html(<Button variant="bare" aria-label="x" />)).toBe(
      '<button type="button" class="bare" aria-label="x"></button>',
    );
  });
});

describe("Button variants", () => {
  it("adds ghost, danger and the small size", () => {
    expect(
      html(
        <Button variant="ghost" size="sm">
          x
        </Button>,
      ),
    ).toBe('<button type="button" class="ghost size-sm">x</button>');
    expect(html(<Button variant="danger">x</Button>)).toBe('<button type="button" class="danger">x</button>');
    expect(
      html(
        <Button size="sm" className="grow">
          x
        </Button>,
      ),
    ).toBe('<button type="button" class="size-sm grow">x</button>');
  });
});

describe("Input / Checkbox", () => {
  it("defaults to a text field", () => {
    expect(html(<Input value="a" readOnly />)).toBe('<input type="text" readonly="" value="a"/>');
    expect(html(<Input type="search" />)).toBe('<input type="search"/>');
  });
  it("renders a checkbox", () => {
    expect(html(<Checkbox checked readOnly />)).toBe('<input type="checkbox" readonly="" checked=""/>');
  });
});

describe("Select", () => {
  it("renders string and object options with a placeholder", () => {
    expect(html(<Select value="b" onChange={() => {}} placeholder="Pick" options={["a", "b"]} />)).toBe(
      '<select><option value="">Pick</option><option value="a">a</option><option value="b" selected="">b</option></select>',
    );
    expect(html(<Select value="1" onChange={() => {}} options={[{ value: "1", label: "One" }]} />)).toBe(
      '<select><option value="1" selected="">One</option></select>',
    );
  });
  it("accepts option children", () => {
    expect(
      html(
        <Select defaultValue="x">
          <option>x</option>
        </Select>,
      ),
    ).toBe('<select><option selected="">x</option></select>');
  });
});

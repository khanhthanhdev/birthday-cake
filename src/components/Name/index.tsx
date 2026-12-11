import type {
  ChangeEvent,
  CSSProperties,
  Dispatch,
  KeyboardEventHandler,
  Ref,
  SetStateAction,
} from "react";

interface NameProps {
  ref: Ref<HTMLInputElement>;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  shareMode: boolean;
  playing: boolean;
  run: boolean;
  onKeyDown: KeyboardEventHandler<HTMLInputElement>;
}

const inputStyle: CSSProperties = {
  fontFamily: "Montserrat, sans-serif",
  fontWeight: "bold",
  fontSize: "2rem",
  color: "#f0e4d0",
  opacity: 0.9,
  border: 0,
  outline: 0,
  backgroundColor: "#000000",
  width: 400,
};

export const Name = ({
  ref,
  name,
  setName,
  shareMode,
  playing,
  run,
  onKeyDown,
}: NameProps) => {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setName(value);
    const url = new URL(window.location.href);
    url.searchParams.set("name", value);
    window.history.replaceState(null, "", url);
  };

  const locked = shareMode || playing;

  return (
    <div
      style={{
        position: "absolute",
        top: "25%",
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        justifyContent: "center",
        width: "100dvw",
        zIndex: 40,
      }}
    >
      <input
        id="name"
        ref={ref}
        style={
          locked
            ? {
                ...inputStyle,
                appearance: "none",
                backgroundColor: "transparent",
                textAlign: "center",
                display: name.length > 0 ? "block" : "none",
              }
            : inputStyle
        }
        value={name}
        onChange={onChange}
        onKeyDown={onKeyDown}
        disabled={locked || run}
        readOnly={locked || run}
        spellCheck={false}
        autoFocus
        placeholder="Enter your name"
      />
    </div>
  );
};
